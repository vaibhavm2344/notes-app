import React, { useState } from "react";
import { insideOf } from "../folders";
import ConfirmDialog from "./ConfirmDialog";
import FolderDialog from "./FolderDialog";
import LabelDialog from "./LabelDialog";

function DeletePlace({ open, title, text, confirmLabel, onClose, onDelete }) {
  const [isBusy, setBusy] = useState(false);
  return (
    <ConfirmDialog
      open={open}
      title={title}
      text={text}
      confirmLabel={isBusy ? "Deleting…" : confirmLabel}
      isBusy={isBusy}
      onCancel={onClose}
      onConfirm={async () => {
        setBusy(true);
        await onDelete();
        onClose();
      }}
    />
  );
}

// The dialogs that the sidebar opens. `dialog` is { open, kind, item, parentId }.
// Give it a new `key` for every opening. The two onDelete functions show their own errors.
function PlaceDialogs({ dialog, folders, labels, onClose, onDeleteFolder, onDeleteLabel }) {
  const { open, kind, item, parentId } = dialog;
  const shared = { open, onClose };
  switch (kind) {
    case "folder":
      return (
        <FolderDialog
          {...shared}
          folder={item}
          startParentId={parentId}
          folders={folders.folders}
          onSave={(folder) => (item ? folders.update(item.id, folder) : folders.create(folder))}
        />
      );
    case "label":
      return (
        <LabelDialog {...shared} label={item} onSave={(label) => (item ? labels.update(item.id, label) : labels.create(label))} />
      );
    case "delete-folder": {
      const hasInside = insideOf(folders.folders, item.id).size > 1;
      return (
        <DeletePlace
          {...shared}
          title="Delete this folder?"
          text={`“${item.fullName}”${hasInside ? " and the folders inside it" : ""} will be deleted. The notes stay, and move ${item.parent_id ? "to the folder above" : "out of the folder"}.`}
          confirmLabel="Delete folder"
          onDelete={() => onDeleteFolder(item.id)}
        />
      );
    }
    case "delete-label":
      return (
        <DeletePlace
          {...shared}
          title="Delete this label?"
          text={`“${item.name}” will be taken off all your notes. The notes themselves stay.`}
          confirmLabel="Delete label"
          onDelete={() => onDeleteLabel(item.id)}
        />
      );
    default:
      return null;
  }
}

export default PlaceDialogs;
