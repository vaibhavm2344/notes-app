import React from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { formatDate } from "../notesView";

// Shows a whole note. `open` is separate from `note` so the text stays in
// place while the dialog closes.
function NoteDialog({ note, open, onClose, onDelete }) {
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  if (!note) return null;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={isPhone}
      aria-labelledby="note-title"
      slotProps={{ paper: { sx: { borderTop: "10px solid", borderTopColor: "pad.main" } } }}
    >
      <DialogTitle id="note-title" sx={{ fontSize: "1.375rem", fontWeight: 700, overflowWrap: "anywhere" }}>
        {note.title.trim() || "Untitled"}
      </DialogTitle>
      <DialogContent tabIndex={0}>
        <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {note.content.trim() ? note.content : "This note has no text."}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
          Created {formatDate(note.created_at)}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ justifyContent: "space-between", px: 3, pb: 2 }}>
        <Button color="error" onClick={() => onDelete(note)}>
          Delete
        </Button>
        <Button variant="contained" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default NoteDialog;
