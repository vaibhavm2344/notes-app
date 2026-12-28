import React from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import FolderSelect from "./FolderSelect";

// `newFolder` comes from useNewFolder in the dialog around this.
function NewFolderForm({ newFolder, folders }) {
  const { name, setName, parentId, setParentId, isSaving, error, commit } = newFolder;
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        commit();
      }}
      sx={{ display: "grid", gap: 1.5, mt: 1 }}
    >
      <Box sx={{ display: "flex", gap: 1 }}>
        <TextField fullWidth size="small" label="New folder" value={name} onChange={(event) => setName(event.target.value)} />
        <Button type="submit" variant="outlined" disabled={!name.trim() || isSaving} sx={{ flexShrink: 0 }}>
          Add folder
        </Button>
      </Box>
      {folders.length > 0 && name.trim() && (
        <FolderSelect label="Put it in" value={parentId} folders={folders} onChange={setParentId} />
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Box>
  );
}

export default NewFolderForm;
