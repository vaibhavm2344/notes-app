import { useState } from "react";

// useState that remembers its value in this browser. Values outside
// `allowed` are ignored, and blocked storage falls back to memory.
export function usePreference(key, allowed, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return allowed.includes(saved) ? saved : initial;
    } catch {
      return initial;
    }
  });

  function update(next) {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // The choice still applies until the page is reloaded.
    }
  }

  return [value, update];
}

// A set of IDs that is remembered in the same way.
export function useStoredSet(key) {
  const [ids, setIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return new Set(Array.isArray(saved) ? saved : []);
    } catch {
      return new Set();
    }
  });

  function toggle(id) {
    const next = new Set(ids);
    if (!next.delete(id)) next.add(id);
    setIds(next);
    try {
      localStorage.setItem(key, JSON.stringify([...next]));
    } catch {
      // It still applies until the page is reloaded.
    }
  }

  return [ids, toggle];
}
