import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import { useNewFolder } from "../hooks/useNewFolder";
import NewFolderForm from "./NewFolderForm";

const NONE = "none";

// `onSave` gets the chosen folder ID or null, and throws if it was not saved.
function NoteFolderDialog({ folderId = null, open, folders, onClose, onCreateFolder, onSave }) {
  const [chosen, setChosen] = useState(folderId);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const newFolder = useNewFolder(async (folder) => {
    const created = await onCreateFolder(folder);
    setChosen(created.id);
    return created;
  });
  // The folder may have been deleted while this was open.
  const value = folders.some((f) => f.id === chosen) ? chosen : NONE;

  async function save() {
    const typed = await newFolder.commit();
    if (typed === false) return;
    setSaving(true);
    setError("");
    try {
      await onSave(typed ? typed.id : value === NONE ? null : value);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="note-folder-title">
      <DialogTitle id="note-folder-title" sx={{ fontWeight: 700 }}>Folder for this note</DialogTitle>
      <DialogContent>
        <RadioGroup aria-labelledby="note-folder-title" value={value} onChange={(event) => setChosen(event.target.value === NONE ? null : event.target.value)}>
          <FormControlLabel value={NONE} control={<Radio />} label="No folder" />
          {folders.map((folder) => (
            <FormControlLabel
              key={folder.id}
              value={folder.id}
              control={<Radio slotProps={{ input: { "aria-label": folder.fullName } }} />}
              label={folder.name}
              sx={{ pl: folder.depth * 3, overflowWrap: "anywhere" }}
            />
          ))}
        </RadioGroup>
        <NewFolderForm newFolder={newFolder} folders={folders} />
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose} disabled={isSaving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={isSaving || newFolder.isSaving}>Move here</Button>
      </DialogActions>
    </Dialog>
  );
}

export default NoteFolderDialog;
