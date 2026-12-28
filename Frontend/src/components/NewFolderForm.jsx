import React from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import FolderSelect from "./FolderSelect";

// `newFolder` comes from useNewFolder in the panel around this.
function NewFolderForm({ newFolder, folders, submitLabel, onSubmit }) {
  const { name, setName, parentId, setParentId, isSaving, error } = newFolder;
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onSubmit();
      }}
      sx={{ display: "grid", gap: 1.5, mt: 1.5 }}
    >
      <TextField size="small" label="New folder" value={name} onChange={(event) => setName(event.target.value)} />
      {folders.length > 0 && name.trim() && (
        <FolderSelect label="Put it in" value={parentId} folders={folders} onChange={setParentId} />
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {name.trim() && <Button type="submit" variant="contained" size="small" disabled={isSaving}>{submitLabel}</Button>}
    </Box>
  );
}

export default NewFolderForm;
