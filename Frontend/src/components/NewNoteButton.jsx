import React from "react";
import AddIcon from "@mui/icons-material/Add";
import TemplateIcon from "@mui/icons-material/DashboardCustomizeOutlined";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";

const button = { justifyContent: "flex-start", gap: 1.5, px: 2, py: 1.75, font: "inherit", fontWeight: 600, color: "primary.main" };

// Looks like the top sheet of the pad, and opens the editor.
function NewNoteButton({ onWrite, onTemplates }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        display: "flex", borderTop: "10px solid", borderTopColor: "pad.main",
        "&:hover": { borderColor: "primary.main", borderTopColor: "pad.main" },
      }}
    >
      <ButtonBase onClick={onWrite} aria-haspopup="dialog" sx={{ ...button, flex: 1 }}>
        <AddIcon />
        Write a note
      </ButtonBase>
      <Divider orientation="vertical" flexItem />
      <ButtonBase onClick={onTemplates} aria-haspopup="dialog" sx={button}>
        <TemplateIcon />
        Templates
      </ButtonBase>
    </Paper>
  );
}

export default NewNoteButton;
