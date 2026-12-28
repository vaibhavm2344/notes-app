import { useCallback, useEffect, useRef, useState } from "react";
import { getNotes } from "../api";

const EMPTY = { status: "loading", notes: [], total: 0, cursor: null, error: "", moreError: "", isLoadingMore: false };

function belongs(note, { view, label, folder, pinned }, isInFolder) {
  const place = note.trashed_at ? "trash" : note.archived ? "archive" : "active";
  const inView = view === "all" ? place !== "trash" : place === view;
  const hasLabels = !label || label.split(",").every((id) => note.label_ids.includes(id));
  return inView && hasLabels && (!pinned || note.pinned) && (!folder || isInFolder(note.folder_id));
}

// Puts a changed note into the list, or takes it out if it has moved away.
// `isNewHere` says that it was not part of the list before. Otherwise a note
// that is not shown may just be on a page that is still to come.
function withNote(state, note, query, isInFolder, isNewHere) {
  const isListed = state.notes.some((n) => n.id === note.id);
  if (!belongs(note, query, isInFolder)) return isListed ? withoutNote(state, note.id) : state;
  if (isListed) return { ...state, notes: state.notes.map((n) => (n.id === note.id ? note : n)) };
  const isCounted = !isNewHere && state.cursor !== null;
  return { ...state, notes: [note, ...state.notes], total: state.total + (isCounted ? 0 : 1) };
}

function withoutNote(state, id) {
  const notes = state.notes.filter((n) => n.id !== id);
  return { ...state, notes, total: state.total - (state.notes.length - notes.length) };
}

// Holds the notes for one query, as sent to the server. The first page loads by
// itself, and `loadMore` adds the next one. `query` must keep its identity while
// nothing in it changes. A new `place`, such as another folder, starts from an
// empty list, while a new filter keeps the old results until the new ones are
// here. `isInFolder` says whether a folder ID is the one in the query, or
// inside it.
export function useNotes(query, { userId, place: placeName, isInFolder }) {
  const scope = `${userId}/${placeName}`;
  const [state, setState] = useState({ ...EMPTY, scope });
  // `changes` holds edits made while a page loads. They are applied on top of
  // the result, which may have been read before them.
  const latest = useRef({ load: 0, changes: null });

  const inFolder = useRef(isInFolder);
  useEffect(() => {
    inFolder.current = isInFolder;
  });

  const load = useCallback(
    async (cursor) => {
      const number = latest.current.load + 1;
      latest.current = { load: number, changes: [] };
      setState((prev) => {
        if (cursor) return { ...prev, isLoadingMore: true, moreError: "" };
        // Searching and filtering keep the old results in view until the new ones arrive.
        return prev.scope === scope && prev.status === "ready" ? { ...prev, isLoadingMore: false } : { ...EMPTY, scope };
      });

      let page;
      let error;
      try {
        page = await getNotes({ ...query, cursor });
      } catch (err) {
        error = err.message;
      }
      const { load: newest, changes } = latest.current;
      if (newest !== number) return; // Something else was asked for meanwhile.
      latest.current.changes = null;

      setState((prev) => {
        let next;
        if (error && cursor) next = { ...prev, isLoadingMore: false, moreError: error };
        else if (error) next = { ...EMPTY, scope, status: "error", error };
        else {
          const known = new Set(cursor ? prev.notes.map((n) => n.id) : []);
          const added = page.notes.filter((n) => !known.has(n.id));
          next = {
            ...EMPTY,
            scope,
            status: "ready",
            notes: cursor ? [...prev.notes, ...added] : added,
            total: page.total ?? prev.total,
            cursor: page.nextCursor,
          };
        }
        // While more was loading, the list on screen already took the changes.
        return changes.reduce((value, change) => change(value), next);
      });
    },
    [query, scope]
  );

  useEffect(() => {
    if (userId) load(null);
  }, [userId, load]);

  // A list that could not be loaded is tried again when the connection returns.
  const hasFailed = state.status === "error";
  useEffect(() => {
    if (!hasFailed) return undefined;
    const retry = () => load(null);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [hasFailed, load]);

  const change = useCallback((update) => {
    latest.current.changes?.push(update);
    setState(update);
  }, []);
  const place = useCallback(
    (note, { isNewHere = true } = {}) => change((prev) => withNote(prev, note, query, inFolder.current, isNewHere)),
    [change, query]
  );
  const remove = useCallback((id) => change((prev) => withoutNote(prev, id)), [change]);
  const map = useCallback((update) => change((prev) => ({ ...prev, notes: prev.notes.map(update) })), [change]);

  // Until the effect above runs, the state still belongs to the previous list.
  const current = state.scope === scope ? state : EMPTY;
  return {
    ...current,
    hasMore: current.cursor !== null,
    reload: () => load(null),
    // Not while something is loading: the end of the old list may come into view
    // just as a new search starts, and its cursor does not fit the new one.
    loadMore: () => latest.current.changes === null && load(current.cursor),
    place,
    remove,
    map,
  };
}
