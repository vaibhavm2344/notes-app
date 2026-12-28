import { useState } from "react";

const KEY = "notes.recentSearches";
const MAX = 6;

function read(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.userId === userId && Array.isArray(saved.items) ? saved.items.filter((i) => typeof i === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function forgetSearches() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored then.
  }
}

// Kept in this browser only, for one person, and removed when they sign out.
export function useRecentSearches(userId) {
  const [state, setState] = useState({ userId: null, items: [] });
  if (userId && state.userId !== userId) setState({ userId, items: read(userId) });

  function remember(text) {
    const search = text.trim();
    if (search.length < 2) return;
    const items = [search, ...state.items.filter((i) => i.toLowerCase() !== search.toLowerCase())].slice(0, MAX);
    setState({ userId, items });
    try {
      localStorage.setItem(KEY, JSON.stringify({ userId, items }));
    } catch {
      // They still show until the page is reloaded.
    }
  }

  function clear() {
    setState({ userId, items: [] });
    forgetSearches();
  }

  return { items: state.items, remember, clear };
}
