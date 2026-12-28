import { useState } from "react";

// The name typed into a "New label" box. `commit` adds it, and is also called
// by the dialog's own button, so a name typed but not added is never lost.
// It resolves to the new label, null if the box was empty, or false on failure.
export function useNewLabel(onCreate) {
  const [name, setName] = useState("");
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function commit() {
    if (!name.trim()) return null;
    if (isSaving) return false;
    setSaving(true);
    setError("");
    try {
      const label = await onCreate({ name });
      setName("");
      return label;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { name, setName, isSaving, error, commit };
}
