import { useSyncExternalStore } from "react";

// One clock for every "5 min ago" on the page.
let now = Date.now();
let timer = null;
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    now = Date.now();
    listeners.forEach((tell) => tell());
  }, 30_000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = null;
    }
  };
}

// The time, updated twice a minute.
export const useNow = () => useSyncExternalStore(subscribe, () => now);
