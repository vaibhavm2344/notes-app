import { useSyncExternalStore } from "react";

function subscribe(listener) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

// False only when the device is sure that it has no connection.
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine);
