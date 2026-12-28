import { useCallback, useEffect, useRef, useState } from "react";
import { createNote, getNote, organizeNote, restoreVersion, updateNote } from "../api";
import { createAutosave } from "../autosave";
import { dropDraft, keepDraft, newKey, newNoteId, readDraft } from "../drafts";
import { bodyFromText, EMPTY_BODY, isSameNote, measure } from "../editor/content";
import { lengthProblem } from "../notesView";

const isBlank = ({ title, text, files }) => !title.trim() && !text.trim() && files === 0;
const NOTHING = { title: "", body: EMPTY_BODY, text: "", length: 0, files: 0 };

const KEEP_AFTER_MS = 300; // After the last key, so that typing stays quick.

// Loads a note into an editable draft and keeps it saved. With no `noteId` it
// starts a new note, which is created on the first save. `start` holds what a
// new note begins with: labelIds, folderId, clientKey and maybe a template.
//
// Unsaved text is also kept in this browser (see drafts.js). If some is found
// here, from a page that was closed too early, it is put back and then saved.
export function useNoteDraft({ noteId, userId, start, onSaved }) {
  const [load, setLoad] = useState({ state: noteId ? "loading" : "ready", error: "" });
  const [note, setNote] = useState(null); // The saved version.
  const [current, setCurrent] = useState(() => {
    const kept = noteId || !start.clientKey ? null : readDraft(userId, newNoteId(start.clientKey));
    const text = kept ? { title: kept.title, body: kept.body } : start.template;
    return text ? { ...text, ...measure(text.body), isRecovered: Boolean(kept) } : NOTHING;
  }); // What is on screen.
  // Text to put in the editor. A new `key` makes the editor start again.
  const [initial, setInitial] = useState({ key: 0, body: current.body });
  const [status, setStatus] = useState({ state: "saved", error: null });
  const [isKept, setKept] = useState(true); // False if the browser refuses.

  const saved = useRef(null); // Same as `note`, for use while saving.
  const draft = useRef(current); // Same as `current`, always up to date.
  const lastSent = useRef(null);
  const clientKey = useRef(start.clientKey ?? null);
  const keepTimer = useRef(null);
  const lastState = useRef("saved");
  const mustKeep = useRef(false); // The next save replaces someone's text.
  // Where a note that is not created yet will go.
  const [newPlace, setNewPlace] = useState({ labelIds: start.labelIds, folderId: start.folderId });
  const props = useRef({ newPlace, onSaved });
  useEffect(() => {
    props.current = { newPlace, onSaved };
  });

  const draftId = useCallback(() => {
    if (saved.current || noteId) return saved.current?.id ?? noteId;
    clientKey.current ??= newKey();
    return newNoteId(clientKey.current);
  }, [noteId]);

  // Keeps what is on screen in this browser.
  const keep = useCallback(() => {
    clearTimeout(keepTimer.current);
    if (isBlank(draft.current)) {
      dropDraft(userId, draftId());
      return false;
    }
    const { title, body } = draft.current;
    const origin = saved.current
      ? { revision: saved.current.revision }
      : { clientKey: clientKey.current, ...props.current.newPlace };
    const isDone = keepDraft(userId, draftId(), { title, body, ...origin });
    setKept(isDone);
    return isDone;
  }, [userId, draftId]);

  const forget = useCallback(() => {
    clearTimeout(keepTimer.current);
    dropDraft(userId, draftId());
  }, [userId, draftId]);

  const autosaveRef = useRef(null);
  const accept = useCallback(
    (next) => {
      const before = draftId();
      saved.current = next;
      setNote(next);
      // The kept text must name the note, and the revision, it now belongs to.
      if (before !== next.id) dropDraft(userId, before);
      if (autosaveRef.current?.isDirty()) keep();
      props.current.onSaved(next);
    },
    [userId, draftId, keep]
  );

  const save = useCallback(
    async (sending) => {
      if (!saved.current) {
        draftId(); // Makes the key, if there is none yet.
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
        if (err.latest && isSameNote(err.latest, sending)) return accept(err.latest);
        const isOurs = err.latest && previous && isSameNote(err.latest, previous);
        if (!isOurs) throw err;
        accept(err.latest);
        accept(await put());
      }
    },
    [accept, draftId]
  );

  const [autosave] = useState(() =>
    createAutosave({
      save,
      onStatus(next) {
        lastState.current = next.state;
        if (next.state === "saved") forget();
        setStatus(next);
      },
    })
  );
  useEffect(() => {
    autosaveRef.current = autosave;
    return () => {
      autosave.dispose();
      clearTimeout(keepTimer.current);
    };
  }, [autosave]);

  const show = useCallback((next) => {
    const body = next.body ?? bodyFromText(next.content);
    saved.current = next;
    draft.current = { title: next.title, body, ...measure(body) };
    lastSent.current = null;
    setNote(next);
    setCurrent(draft.current);
    setInitial((prev) => ({ key: prev.key + 1, body }));
  }, []);

  // Hands what is on screen to the autosave.
  const change = useCallback(() => {
    const { title, body } = draft.current;
    const cannotSave = isBlank(draft.current) || lengthProblem(draft.current) !== "";
    autosave.change(cannotSave ? null : { title, body });
  }, [autosave]);

  // Puts text back that was kept for this note. It is saved over the revision
  // it was written on, so if the note has changed since, the person decides.
  const recover = useCallback(
    (loaded) => {
      const kept = readDraft(userId, loaded.id);
      if (!kept || loaded.trashed_at) return;
      if (isSameNote(loaded, kept)) return dropDraft(userId, loaded.id); // It did arrive.
      saved.current = { ...loaded, revision: kept.revision };
      draft.current = { title: kept.title, body: kept.body, ...measure(kept.body), isRecovered: true };
      setCurrent(draft.current);
      setInitial((prev) => ({ key: prev.key + 1, body: kept.body }));
      change();
    },
    [userId, change]
  );

  const open = useCallback(async () => {
    setLoad({ state: "loading", error: "" });
    try {
      const loaded = await getNote(noteId);
      show(loaded);
      recover(loaded);
      setLoad({ state: "ready", error: "" });
    } catch (err) {
      setLoad({ state: "error", error: err.message, kept: err.isMissing ? readDraft(userId, noteId) : null });
    }
  }, [noteId, userId, show, recover]);

  // A note that could not be opened is tried again when the connection returns.
  const hasFailed = load.state === "error";
  useEffect(() => {
    if (!hasFailed) return undefined;
    window.addEventListener("online", open);
    return () => window.removeEventListener("online", open);
  }, [hasFailed, open]);

  useEffect(() => {
    if (noteId) open();
    else if (draft.current.isRecovered) change();
  }, [noteId, open, change]);

  function edit(values) {
    if (saved.current?.trashed_at) return;
    draft.current = { ...draft.current, ...values };
    setCurrent(draft.current);
    change();
    clearTimeout(keepTimer.current);
    keepTimer.current = setTimeout(keep, KEEP_AFTER_MS);
  }

  // Warns before the tab closes, and saves at once when the connection returns.
  const isUnsaved = status.state !== "saved";
  useEffect(() => {
    if (!isUnsaved) return undefined;
    const warn = (event) => event.preventDefault();
    const retry = () => autosave.flush();
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", keep);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", keep);
      window.removeEventListener("online", retry);
    };
  }, [isUnsaved, autosave, keep]);

  return {
    load,
    reopen: open,
    note,
    current,
    initial,
    status,
    isBlank: isBlank(current),
    problem: lengthProblem(current),
    draftId,
    isKept,
    // Leaves the text to useDraftSync, which saves it later. Returns false if it
    // could never be saved as it is, or if this browser cannot keep it.
    keepForLater: () => !["stopped", "failed"].includes(lastState.current) && !lengthProblem(draft.current) && keep(),
    forget,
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
