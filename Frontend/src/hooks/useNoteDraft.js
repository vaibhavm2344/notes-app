import { useCallback, useEffect, useRef, useState } from "react";
import { createNote, getNote, organizeNote, updateNote } from "../api";
import { createAutosave } from "../autosave";
import { bodyFromText, EMPTY_BODY, isSameBody, measure } from "../editor/content";
import { lengthProblem } from "../notesView";

const isBlank = ({ title, text, files }) => !title.trim() && !text.trim() && files === 0;
const NOTHING = { title: "", body: EMPTY_BODY, text: "", length: 0, files: 0 };

// Works on plain http pages too, unlike crypto.randomUUID.
function newKey() {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

const isSame = (note, draft) => note.title === draft.title && note.body !== null && isSameBody(note.body, draft.body);

// Loads a note into an editable draft and keeps it saved. With no `noteId` it
// starts a new note, which is created on the first save.
export function useNoteDraft({ noteId, labelIds, isReadOnly, onSaved }) {
  const [load, setLoad] = useState({ state: noteId ? "loading" : "ready", error: "" });
  const [note, setNote] = useState(null); // The saved version.
  const [current, setCurrent] = useState(NOTHING); // What is on screen.
  // Text to put in the editor. A new `key` makes the editor start again.
  const [initial, setInitial] = useState({ key: 0, body: EMPTY_BODY });
  const [status, setStatus] = useState({ state: "saved", error: null });

  const saved = useRef(null); // Same as `note`, for use while saving.
  const draft = useRef(NOTHING); // Same as `current`, always up to date.
  const lastSent = useRef(null);
  const clientKey = useRef(null);
  const [newLabels, setNewLabels] = useState(labelIds); // For a note not created yet.
  const props = useRef({ newLabels, onSaved });
  useEffect(() => {
    props.current = { newLabels, onSaved };
  });

  const accept = useCallback((next) => {
    saved.current = next;
    setNote(next);
    props.current.onSaved(next);
  }, []);

  const save = useCallback(
    async (sending) => {
      if (!saved.current) {
        clientKey.current ??= newKey();
        const created = await createNote({ ...sending, labelIds: props.current.newLabels, clientKey: clientKey.current });
        accept(created);
        // An earlier try did reach the server, perhaps with older text.
        if (!created.repeated) return;
      }
      const put = () => updateNote({ id: saved.current.id, ...sending, revision: saved.current.revision });
      const previous = lastSent.current;
      lastSent.current = sending;
      try {
        accept(await put());
      } catch (err) {
        // The other version may be our own: saved, but the answer got lost.
        const isOurs = err.latest && previous && isSame(err.latest, previous);
        if (!isOurs) throw err;
        accept(err.latest);
        accept(await put());
      }
    },
    [accept]
  );

  const [autosave] = useState(() => createAutosave({ save, onStatus: setStatus }));
  useEffect(() => () => autosave.dispose(), [autosave]);

  const show = useCallback((next) => {
    const body = next.body ?? bodyFromText(next.content);
    saved.current = next;
    draft.current = { title: next.title, body, ...measure(body) };
    lastSent.current = null;
    setNote(next);
    setCurrent(draft.current);
    setInitial((prev) => ({ key: prev.key + 1, body }));
  }, []);

  const open = useCallback(async () => {
    setLoad({ state: "loading", error: "" });
    try {
      show(await getNote(noteId));
      setLoad({ state: "ready", error: "" });
    } catch (err) {
      setLoad({ state: "error", error: err.message });
    }
  }, [noteId, show]);

  useEffect(() => {
    if (noteId) open();
  }, [noteId, open]);

  function edit(change) {
    if (isReadOnly) return;
    draft.current = { ...draft.current, ...change };
    setCurrent(draft.current);
    const { title, body } = draft.current;
    const cannotSave = isBlank(draft.current) || lengthProblem(draft.current) !== "";
    autosave.change(cannotSave ? null : { title, body });
  }

  // Warns before the tab closes, and saves at once when the connection returns.
  const isUnsaved = status.state !== "saved";
  useEffect(() => {
    if (!isUnsaved) return undefined;
    const warn = (event) => event.preventDefault();
    const retry = () => autosave.flush();
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", retry);
    };
  }, [isUnsaved, autosave]);

  return {
    load,
    reopen: open,
    note,
    current,
    initial,
    status,
    isBlank: isBlank(current),
    problem: lengthProblem(current),
    setTitle: (title) => edit({ title }),
    setBody: (body) => edit({ body, ...measure(body) }),
    flush: autosave.flush,

    labelIds: note?.label_ids ?? newLabels,
    async setLabels(ids) {
      await autosave.flush(); // Creates a new note that has text already.
      if (!saved.current) return setNewLabels(ids);
      const { label_ids } = await organizeNote(saved.current.id, { labelIds: ids });
      // Only the labels: typing may have moved the rest on meanwhile.
      accept({ ...saved.current, label_ids });
    },

    // After a conflict: save over the other version, or load it instead.
    keepMine() {
      saved.current = status.error.latest;
      return autosave.resume();
    },
    takeOther() {
      const { latest } = status.error;
      autosave.reset();
      show(latest);
      props.current.onSaved(latest);
    },
  };
}
