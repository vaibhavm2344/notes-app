import React from "react";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";

const TOP = "top"; // A select cannot hold null.

// Chooses the folder that another one goes in.
function FolderSelect({ label, value, folders, without = new Set(), onChange, ...props }) {
  return (
    <TextField
      select
      size="small"
      label={label}
      value={value ?? TOP}
      onChange={(event) => onChange(event.target.value === TOP ? null : event.target.value)}
      {...props}
    >
      <MenuItem value={TOP}>No other folder</MenuItem>
      {folders
        .filter((folder) => !without.has(folder.id))
        .map((folder) => (
          <MenuItem key={folder.id} value={folder.id} sx={{ whiteSpace: "normal" }}>
            {folder.fullName}
          </MenuItem>
        ))}
    </TextField>
  );
}

export default FolderSelect;
