import React from "react";
import ConfirmDialog from "./ConfirmDialog";

function DeleteDialog({ note, open, isDeleting, onCancel, onConfirm }) {
  if (!note) return null;
  const title = note.title.trim();
  return (
    <ConfirmDialog
      open={open}
      title="Delete this note?"
      text={`${title ? `“${title}”` : "This untitled note"} will be deleted for good. You can’t undo this.`}
      confirmLabel={isDeleting ? "Deleting…" : "Delete note"}
      isBusy={isDeleting}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export default DeleteDialog;
