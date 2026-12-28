import { useCallback, useEffect, useRef, useState } from "react";
import { getNotes } from "../api";

const viewOf = (note) => (note.trashed_at ? "trash" : note.archived ? "archive" : "active");

// Puts a changed note into the list for `view`, or takes it out if it has
// moved to another one.
function placeIn(notes, note, view) {
  if (viewOf(note) !== view) return notes.filter((n) => n.id !== note.id);
  return notes.some((n) => n.id === note.id)
    ? notes.map((n) => (n.id === note.id ? note : n))
    : [note, ...notes];
}

// Holds the notes of one view: active, archive or trash. Loads once there is
// a user, and again if a different one signs in.
export function useNotes(view, userId) {
  const [state, setState] = useState({ view, status: "loading", notes: [], error: "" });
  const latest = useRef({ load: 0, view, changes: null });

  const reload = useCallback(async () => {
    const load = latest.current.load + 1;
    // Changes made while loading are kept and applied on top of the result.
    latest.current = { load, view, changes: [] };
    setState({ view, status: "loading", notes: [], error: "" });
    let next;
    try {
      next = { view, status: "ready", notes: await getNotes(view), error: "" };
    } catch (err) {
      next = { view, status: "error", notes: [], error: err.message };
    }
    if (latest.current.load !== load) return; // The view changed meanwhile.
    next.notes = latest.current.changes.reduce((notes, change) => change(notes), next.notes);
    latest.current.changes = null;
    setState(next);
  }, [view]);

  useEffect(() => {
    if (userId) reload();
  }, [userId, reload]);

  const change = useCallback((update) => {
    if (latest.current.changes) latest.current.changes.push(update);
    else setState((prev) => ({ ...prev, notes: update(prev.notes) }));
  }, []);

  const place = useCallback(
    (note) => change((notes) => placeIn(notes, note, latest.current.view)),
    [change]
  );
  const remove = useCallback((id) => change((notes) => notes.filter((n) => n.id !== id)), [change]);
  const map = useCallback((update) => change((notes) => notes.map(update)), [change]);

  // Until the effect above runs, the state still belongs to the previous view.
  const current = state.view === view ? state : { status: "loading", notes: [], error: "" };
  return { notes: current.notes, status: current.status, error: current.error, reload, place, remove, map };
}
