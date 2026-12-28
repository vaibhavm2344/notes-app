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
