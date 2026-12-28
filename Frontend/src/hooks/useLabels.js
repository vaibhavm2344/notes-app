import { useCallback, useEffect, useState } from "react";
import * as api from "../api";

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true });

export function useLabels(userId) {
  const [labels, setLabels] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const reload = useCallback(async () => {
    setStatus("loading");
    try {
      setLabels((await api.getLabels()).sort(byName));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (userId) reload();
  }, [userId, reload]);

  // These throw on failure, so the form that called them can show why.
  async function create(label) {
    const created = await api.createLabel(label);
    setLabels((prev) => [...prev, created].sort(byName));
    return created;
  }

  async function update(id, change) {
    const updated = await api.updateLabel(id, change);
    setLabels((prev) => prev.map((l) => (l.id === id ? updated : l)).sort(byName));
  }

  async function remove(id) {
    try {
      await api.removeLabel(id);
    } catch (err) {
      if (!err.isMissing) throw err; // Already gone, which is what was asked for.
    }
    setLabels((prev) => prev.filter((l) => l.id !== id));
  }

  return { labels, status, reload, create, update, remove };
}
