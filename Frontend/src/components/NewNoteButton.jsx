import React from "react";
import AddIcon from "@mui/icons-material/Add";
import ButtonBase from "@mui/material/ButtonBase";
import Paper from "@mui/material/Paper";

// Looks like the top sheet of the pad, and opens the editor.
function NewNoteButton({ onClick }) {
  return (
    <Paper
      variant="outlined"
      sx={{ borderTop: "10px solid", borderTopColor: "pad.main", "&:hover": { borderColor: "primary.main", borderTopColor: "pad.main" } }}
    >
      <ButtonBase
        onClick={onClick}
        aria-haspopup="dialog"
        sx={{ width: "100%", justifyContent: "flex-start", gap: 1.5, px: 2, py: 1.75, font: "inherit", fontWeight: 600, color: "primary.main" }}
      >
        <AddIcon />
        Write a note
      </ButtonBase>
    </Paper>
  );
}

export default NewNoteButton;
