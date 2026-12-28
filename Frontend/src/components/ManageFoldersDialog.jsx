import React, { useState } from "react";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import { insideOf } from "../folders";
import { useNewFolder } from "../hooks/useNewFolder";
import ConfirmDialog from "./ConfirmDialog";
import FolderSelect from "./FolderSelect";
import NewFolderForm from "./NewFolderForm";

function FolderRow({ folder, folders, onUpdate, onDelete }) {
  const [name, setName] = useState(folder.name);
  const [error, setError] = useState("");

  async function save(change) {
    setError("");
    try {
      await onUpdate(folder.id, change);
    } catch (err) {
      setError(err.message);
    }
  }

  function saveName() {
    if (!name.trim()) setName(folder.name); // An empty name means "never mind".
    else if (name.trim() !== folder.name) save({ name });
  }

  return (
    <Box component="li" sx={{ mt: 2, ml: Math.min(folder.depth, 3) * 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <TextField
          size="small"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={saveName}
          onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && saveName()}
          slotProps={{ htmlInput: { "aria-label": `Name of ${folder.fullName}` } }}
          sx={{ flex: "1 1 150px" }}
        />
        <FolderSelect
          label="Is in"
          value={folder.parent_id}
          folders={folders}
          without={insideOf(folders, folder.id)}
          onChange={(parentId) => save({ parentId })}
          sx={{ flex: "1 1 150px" }}
        />
        <Tooltip title="Delete folder">
          <IconButton aria-label={`Delete folder: ${folder.fullName}`} onClick={() => onDelete(folder)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      </Box>
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
    </Box>
  );
}

function ManageFoldersDialog({ open, folders, onClose, onCreate, onUpdate, onDelete }) {
  // Kept while the question closes, so its text does not vanish early.
  const [deleting, setDeleting] = useState({ folder: null, open: false, busy: false });
  const [error, setError] = useState("");
  const newFolder = useNewFolder(onCreate);
  const { folder } = deleting;
  const hasInside = folder && insideOf(folders, folder.id).size > 1;

  async function finish() {
    if ((await newFolder.commit()) !== false) onClose();
  }

  async function confirmDelete() {
    setDeleting((prev) => ({ ...prev, busy: true }));
    setError("");
    try {
      await onDelete(folder.id);
    } catch (err) {
      setError(err.message);
    }
    setDeleting((prev) => ({ ...prev, open: false, busy: false }));
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="folders-title">
        <DialogTitle id="folders-title" sx={{ fontWeight: 700 }}>Folders</DialogTitle>
        <DialogContent>
          <NewFolderForm newFolder={newFolder} folders={folders} />
          {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
          <Box component="ul" aria-label="Your folders" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {folders.map((f) => (
              <FolderRow
                key={f.id}
                folder={f}
                folders={folders}
                onUpdate={onUpdate}
                onDelete={(target) => setDeleting({ folder: target, open: true, busy: false })}
              />
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="contained" onClick={finish} disabled={newFolder.isSaving}>Done</Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={deleting.open}
        title="Delete this folder?"
        text={`“${folder?.fullName}”${hasInside ? " and the folders inside it" : ""} will be deleted. The notes stay, and move ${folder?.parent_id ? "to the folder above" : "out of the folder"}.`}
        confirmLabel={deleting.busy ? "Deleting…" : "Delete folder"}
        isBusy={deleting.busy}
        onCancel={() => setDeleting((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmDelete}
      />
    </>
  );
}

export default ManageFoldersDialog;
