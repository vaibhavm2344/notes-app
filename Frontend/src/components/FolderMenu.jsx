import React, { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import Alert from "@mui/material/Alert";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import { useNewFolder } from "../hooks/useNewFolder";
import NewFolderForm from "./NewFolderForm";
import NotePopover from "./NotePopover";

// `onChange` gets the chosen folder ID or null, and throws if it was not saved.
// Give it a new `key` for every opening.
function FolderMenu({ at, folderId = null, folders, onClose, onCreateFolder, onChange }) {
  const [error, setError] = useState("");
  const newFolder = useNewFolder(onCreateFolder);
  const options = [{ id: null, name: "No folder", fullName: "No folder", depth: 0 }, ...folders];
  // The folder may have been deleted meanwhile.
  const current = folders.some((f) => f.id === folderId) ? folderId : null;

  async function choose(id) {
    setError("");
    try {
      if (id !== current) await onChange(id);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }

  // A name that was typed but not added still counts, unless Escape is pressed.
  async function finish(reason) {
    const created = reason === "escapeKeyDown" ? null : await newFolder.commit();
    if (created) await choose(created.id);
    else if (created === null) onClose();
  }

  return (
    <NotePopover at={at} title="Folder" titleId="note-folder-title" onClose={(event, reason) => finish(reason)}>
      <MenuList autoFocusItem aria-labelledby="note-folder-title" sx={{ mx: -1, py: 0.5 }}>
        {options.map((folder) => (
          <MenuItem
            key={folder.id ?? "none"}
            role="menuitemradio"
            aria-checked={folder.id === current}
            aria-label={folder.fullName}
            selected={folder.id === current}
            onClick={() => choose(folder.id)}
            sx={{ pl: 1.5 + folder.depth * 2, borderRadius: 1, whiteSpace: "normal", overflowWrap: "anywhere", justifyContent: "space-between" }}
          >
            {folder.name}
            {folder.id === current && <CheckIcon fontSize="small" color="primary" />}
          </MenuItem>
        ))}
      </MenuList>
      <NewFolderForm newFolder={newFolder} folders={folders} submitLabel="Add and move" onSubmit={() => finish()} />
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
    </NotePopover>
  );
}

export default FolderMenu;
