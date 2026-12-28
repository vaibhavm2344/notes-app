import { useCallback, useEffect, useRef, useState } from "react";
import { createNote, getNote, organizeNote, restoreVersion, updateNote } from "../api";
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
// starts a new note, which is created on the first save. `start` holds what a
// new note begins with: labelIds, folderId and maybe a template.
export function useNoteDraft({ noteId, start, onSaved }) {
  const [load, setLoad] = useState({ state: noteId ? "loading" : "ready", error: "" });
  const [note, setNote] = useState(null); // The saved version.
  const [current, setCurrent] = useState(() => {
    const { template } = start;
    return template ? { ...template, ...measure(template.body) } : NOTHING;
  }); // What is on screen.
  // Text to put in the editor. A new `key` makes the editor start again.
  const [initial, setInitial] = useState({ key: 0, body: current.body });
  const [status, setStatus] = useState({ state: "saved", error: null });

  const saved = useRef(null); // Same as `note`, for use while saving.
  const draft = useRef(current); // Same as `current`, always up to date.
  const lastSent = useRef(null);
  const clientKey = useRef(null);
  const mustKeep = useRef(false); // The next save replaces someone's text.
  // Where a note that is not created yet will go.
  const [newPlace, setNewPlace] = useState({ labelIds: start.labelIds, folderId: start.folderId });
  const props = useRef({ newPlace, onSaved });
  useEffect(() => {
    props.current = { newPlace, onSaved };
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
        const created = await createNote({ ...sending, ...props.current.newPlace, clientKey: clientKey.current });
        accept(created);
        // An earlier try did reach the server, perhaps with older text.
        if (!created.repeated) return;
      }
      const put = async () => {
        const keepCurrent = mustKeep.current || undefined;
        const next = await updateNote({ id: saved.current.id, ...sending, revision: saved.current.revision, keepCurrent });
        mustKeep.current = false;
        return next;
      };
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
    if (saved.current?.trashed_at) return;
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
    // Counts the text as written by the person, so a template gets saved too.
    touch: () => edit({}),
    setTitle: (title) => edit({ title }),
    setBody: (body) => edit({ body, ...measure(body) }),
    flush: autosave.flush,
    isDirty: autosave.isDirty,
    savedId: () => saved.current?.id ?? null,

    isUntouchedNew: !note && status.state === "saved",

    labelIds: note?.label_ids ?? newPlace.labelIds,
    folderId: note ? note.folder_id : newPlace.folderId,
    // Takes any of labelIds, folderId, pinned, archived and color. The last
    // three need a note that has been created.
    async organize(change) {
      await autosave.flush(); // Creates a new note that has text already.
      if (!saved.current) return setNewPlace((prev) => ({ ...prev, ...change }));
      const { label_ids, folder_id, pinned, archived, color } = await organizeNote(saved.current.id, change);
      // Only these: typing may have moved the rest on meanwhile.
      accept({ ...saved.current, label_ids, folder_id, pinned, archived, color });
    },

    async restore(revision) {
      if (!(await autosave.flush())) throw new Error("Your last changes are not saved yet. Save them first.");
      const restored = await restoreVersion(saved.current.id, revision, saved.current.revision);
      show(restored);
      props.current.onSaved(restored);
    },

    // After a conflict: save over the other version, or load it instead.
    keepMine() {
      saved.current = status.error.latest;
      mustKeep.current = true;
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
