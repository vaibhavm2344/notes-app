import { useCallback, useEffect, useRef, useState } from "react";
import { getCounts } from "../api";

const WAIT_MS = 300;

// The numbers in the sidebar. They are a help only, so if they cannot be
// loaded, none are shown and nothing is said. `refresh` may be called often.
export function useCounts(userId) {
  const [counts, setCounts] = useState(null);
  const timer = useRef(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    latest.current += 1;
    const number = latest.current;
    const next = await getCounts().catch(() => null);
    if (number === latest.current) setCounts(next);
  }, []);

  useEffect(() => {
    if (userId) load();
    return () => clearTimeout(timer.current);
  }, [userId, load]);

  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(load, WAIT_MS);
  }, [load]);

  return { counts, refresh };
}
