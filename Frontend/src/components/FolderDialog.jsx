import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import { insideOf } from "../folders";
import FolderSelect from "./FolderSelect";

// Makes a folder, or changes `folder` if there is one. `onSave` gets
// { name, parentId } and throws if it could not be saved.
function FolderDialog({ open, folder, startParentId = null, folders, onClose, onSave }) {
  const [name, setName] = useState(folder?.name ?? "");
  const [parentId, setParentId] = useState(folder?.parent_id ?? startParentId);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    if (isSaving) return;
    setSaving(true);
    setError("");
    try {
      await onSave({ name, parentId });
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="folder-title">
      <form noValidate onSubmit={save}>
        <DialogTitle id="folder-title">{folder ? "Edit folder" : "New folder"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2 }}>
          <TextField autoFocus margin="dense" label="Name" value={name} onChange={(event) => setName(event.target.value)} />
          {folders.length > 0 && (
            <FolderSelect
              size="medium"
              label="Is in"
              value={parentId}
              folders={folders}
              without={folder ? insideOf(folders, folder.id) : undefined}
              onChange={setParentId}
            />
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button color="inherit" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!name.trim() || isSaving}>{folder ? "Save folder" : "Add folder"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default FolderDialog;
