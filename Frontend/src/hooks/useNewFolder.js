import { useState } from "react";

// The name and place typed into a "New folder" form. Like useNewLabel, `commit`
// resolves to the new folder, null if the box was empty, or false on failure.
export function useNewFolder(onCreate) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState(null);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function commit() {
    if (!name.trim()) return null;
    if (isSaving) return false;
    setSaving(true);
    setError("");
    try {
      const folder = await onCreate({ name, parentId });
      setName("");
      setParentId(null);
      return folder;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  function type(value) {
    setName(value);
    setError("");
  }

  return { name, setName: type, parentId, setParentId, isSaving, error, commit };
}
