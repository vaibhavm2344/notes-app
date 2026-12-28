import React from "react";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { formatDate, wasEdited } from "../notesView";

const clamp = (lines) => ({
  display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: String(lines), overflow: "hidden",
});

function Note({ note, isList, onOpen, onDelete }) {
  const title = note.title.trim();
  return (
    <Paper
      component="li"
      variant="outlined"
      sx={{
        position: "relative", display: "flex", flexDirection: "column", p: 2, pb: 1,
        "&:hover, &:focus-within": { borderColor: "primary.main" },
      }}
    >
      <Typography variant="h2">
        {/* The button's ::after covers the card, so all of it opens the note for editing. */}
        <ButtonBase
          onClick={() => onOpen(note)}
          aria-haspopup="dialog"
          sx={{
            font: "inherit", textAlign: "left", color: title ? "text.primary" : "text.secondary",
            "&::after": { content: '""', position: "absolute", inset: 0 },
          }}
        >
          <Box component="span" sx={{ ...clamp(2), overflowWrap: "anywhere" }}>
            {title || "Untitled"}
          </Box>
        </ButtonBase>
      </Typography>
      {note.content.trim() && (
        <Typography sx={{ mt: 0.75, whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...clamp(isList ? 2 : 7) }}>
          {note.content}
        </Typography>
      )}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mt: "auto", pt: 1 }}>
        <Typography variant="body2" color="text.secondary">
          {wasEdited(note) ? `Edited ${formatDate(note.updated_at)}` : formatDate(note.created_at)}
        </Typography>
        {/* Above the card-wide button, so these get their own clicks. */}
        <Box sx={{ position: "relative", zIndex: 1, display: "flex", mr: -1 }}>
          <Tooltip title="Edit">
            <IconButton
              aria-label={title ? `Edit note: ${title}` : "Edit untitled note"}
              aria-haspopup="dialog"
              onClick={() => onOpen(note)}
              sx={{ color: "text.secondary", "&:hover": { color: "primary.main" } }}
            >
              <EditIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              aria-label={title ? `Delete note: ${title}` : "Delete untitled note"}
              onClick={() => onDelete(note)}
              sx={{ color: "text.secondary", "&:hover": { color: "error.main" } }}
            >
              <DeleteIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Paper>
  );
}

export default Note;
