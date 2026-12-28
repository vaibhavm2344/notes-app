import { useCallback, useEffect, useMemo, useState } from "react";
import * as api from "../api";
import { insideOf, toTree } from "../folders";

export function useFolders(userId) {
  const [folders, setFolders] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const reload = useCallback(async () => {
    setStatus("loading");
    try {
      setFolders(await api.getFolders());
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (userId) reload();
  }, [userId, reload]);

  const tree = useMemo(() => toTree(folders), [folders]);

  // These throw on failure, so the form that called them can show why.
  async function create(folder) {
    const created = await api.createFolder(folder);
    setFolders((prev) => [...prev, created]);
    return created;
  }

  async function update(id, change) {
    const updated = await api.updateFolder(id, change);
    setFolders((prev) => prev.map((f) => (f.id === id ? updated : f)));
  }

  // Resolves to the folders that are gone and where their notes went.
  async function remove(id) {
    const removed = insideOf(folders, id);
    let movedTo = null;
    try {
      ({ moved_to: movedTo } = await api.removeFolder(id));
    } catch (err) {
      if (!err.isMissing) throw err; // Already gone, which is what was asked for.
    }
    setFolders((prev) => prev.filter((f) => !removed.has(f.id)));
    return { removed, movedTo };
  }

  return { folders: tree, status, reload, create, update, remove };
}
