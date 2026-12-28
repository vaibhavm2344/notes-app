import { useCallback, useEffect, useRef, useState } from "react";
import { createNote, updateNote } from "../api";
import { dropDraft, listDrafts, readDraft } from "../drafts";
import { isSameNote } from "../editor/content";

const RETRY_MS = 15_000;
// Another tab may be writing in a note right now, so its newest text is left alone.
const SETTLED_MS = 15_000;

// Saves one draft. Never overwrites what someone wrote elsewhere: that fails
// with an error that is not temporary.
async function send({ id, title, body, clientKey, labelIds, folderId, revision }) {
  let target = { id, revision };
  if (clientKey) {
    const created = await createNote({ title, body, labelIds, folderId, clientKey });
    if (!created.repeated || isSameNote(created, { title, body })) return created;
    // An earlier try did make it, with older text.
    target = { id: created.id, revision: 0 };
  }
  try {
    return await updateNote({ ...target, title, body });
  } catch (err) {
    if (err.latest && isSameNote(err.latest, { title, body })) return err.latest;
    throw err;
  }
}

// Saves text that was left in this browser, as soon as that is possible. It
// works only while `isActive`, which is when no note is open. `waiting` holds
// what is still to be saved, and `stuck` what needs the person to decide.
export function useDraftSync({ userId, isActive, onSent }) {
  const [drafts, setDrafts] = useState([]);
  const [stuck, setStuck] = useState(() => new Set());
  const own = useRef(new Set()); // Left by this tab, so no need to wait.
  const isRunning = useRef(false);
  const latest = useRef({});
  useEffect(() => {
    latest.current = { isActive, stuck, onSent };
  });

  const find = useCallback(
    () => listDrafts(userId).filter((d) => own.current.has(d.id) || Date.now() - d.keptAt > SETTLED_MS),
    [userId]
  );

  const run = useCallback(async () => {
    setDrafts(find());
    if (isRunning.current) return;
    isRunning.current = true;
    for (const draft of find()) {
      if (!navigator.onLine || !latest.current.isActive) break;
      if (latest.current.stuck.has(draft.id)) continue;
      try {
        const note = await send(draft);
        // Something newer may have been written meanwhile.
        if (readDraft(userId, draft.id)?.keptAt === draft.keptAt) dropDraft(userId, draft.id);
        latest.current.onSent(note);
      } catch (err) {
        if (err.isTemporary) break;
        setStuck((prev) => new Set(prev).add(draft.id));
      }
    }
    isRunning.current = false;
    setDrafts(find());
  }, [userId, find]);

  useEffect(() => {
    if (!userId || !isActive) return undefined;
    run();
    const timer = setInterval(run, RETRY_MS);
    window.addEventListener("online", run);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", run);
    };
  }, [userId, isActive, run]);

  return {
    waiting: drafts.filter((d) => !stuck.has(d.id)),
    stuck: drafts.filter((d) => stuck.has(d.id)),
    refresh: () => setDrafts(find()),
    // Call it when a note is closed before it was saved.
    left(id) {
      own.current.add(id);
      setStuck((prev) => new Set([...prev].filter((other) => other !== id)));
    },
    discard(id) {
      dropDraft(userId, id);
      setDrafts(find());
    },
  };
}
