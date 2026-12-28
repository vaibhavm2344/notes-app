import { useCallback, useEffect, useRef, useState } from "react";
import { getNotes } from "../api";

const EMPTY = { status: "loading", notes: [], total: 0, cursor: null, error: "", moreError: "", isLoadingMore: false };

function belongs(note, { view, label, folder }, isInFolder) {
  const place = note.trashed_at ? "trash" : note.archived ? "archive" : "active";
  const inView = view === "all" ? place !== "trash" : place === view;
  return inView && (!label || note.label_ids.includes(label)) && (!folder || isInFolder(note.folder_id));
}

// Puts a changed note into the list, or takes it out if it has moved away.
function withNote(state, note, query, isInFolder) {
  const isListed = state.notes.some((n) => n.id === note.id);
  if (!belongs(note, query, isInFolder)) return isListed ? withoutNote(state, note.id) : state;
  if (isListed) return { ...state, notes: state.notes.map((n) => (n.id === note.id ? note : n)) };
  return { ...state, notes: [note, ...state.notes], total: state.total + 1 };
}

function withoutNote(state, id) {
  const notes = state.notes.filter((n) => n.id !== id);
  return { ...state, notes, total: state.total - (state.notes.length - notes.length) };
}

// Holds the notes for one query: a view, and maybe a label, words and dates.
// The first page loads by itself, and `loadMore` adds the next one.
// `query` must keep its identity while nothing in it changes. `isInFolder` says
// whether a folder ID is the one in the query, or inside it.
export function useNotes(query, userId, isInFolder) {
  // A new scope starts from an empty list. Including the archive is a filter,
  // so it stays in the same one.
  const scope = `${userId}/${query.view === "all" ? "active" : query.view}/${query.label}/${query.folder}`;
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

  const change = useCallback((update) => {
    latest.current.changes?.push(update);
    setState(update);
  }, []);
  const place = useCallback((note) => change((prev) => withNote(prev, note, query, inFolder.current)), [change, query]);
  const remove = useCallback((id) => change((prev) => withoutNote(prev, id)), [change]);
  const map = useCallback((update) => change((prev) => ({ ...prev, notes: prev.notes.map(update) })), [change]);

  // Until the effect above runs, the state still belongs to the previous list.
  const current = state.scope === scope ? state : EMPTY;
  return {
    ...current,
    hasMore: current.cursor !== null,
    reload: () => load(null),
    loadMore: () => load(current.cursor),
    place,
    remove,
    map,
  };
}
