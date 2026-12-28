import React from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";

function DeleteDialog({ note, open, isDeleting, onCancel, onConfirm }) {
  if (!note) return null;
  const title = note.title.trim();
  return (
    <Dialog
      open={open}
      onClose={isDeleting ? undefined : onCancel}
      slotProps={{ paper: { role: "alertdialog" } }}
      aria-labelledby="delete-title"
      aria-describedby="delete-text"
    >
      <DialogTitle id="delete-title" sx={{ fontWeight: 700 }}>Delete this note?</DialogTitle>
      <DialogContent>
        <DialogContentText id="delete-text" sx={{ overflowWrap: "anywhere" }}>
          {title ? `“${title}”` : "This untitled note"} will be deleted for good. You can’t undo this.
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" autoFocus onClick={onCancel} disabled={isDeleting}>
          Cancel
        </Button>
        <Button color="error" variant="contained" onClick={onConfirm} disabled={isDeleting}>
          {isDeleting ? "Deleting…" : "Delete note"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default DeleteDialog;
