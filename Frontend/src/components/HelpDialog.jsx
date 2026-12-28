import React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";

const KEYS = [
  ["Search", "Ctrl + K"],
  ["Save the note now", "Ctrl + S"],
  ["Save and close the note", "Ctrl + Enter"],
  ["Close the note", "Esc"],
  ["Bold, italic, underline", "Ctrl + B, I, U"],
  ["Undo", "Ctrl + Z"],
];

const FACTS = [
  ["Saving", "Notes save by themselves about a second after you stop typing. If something cannot be saved, the note says so and keeps your text."],
  ["Trash", "Deleted notes wait in the trash, where each one shows how long it has left. Until then you can restore it."],
  ["History", "While you edit, the earlier text is kept about every 10 minutes. Open a note and choose History to bring it back."],
];

function HelpDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="help-title">
      <DialogTitle id="help-title">Help</DialogTitle>
      <DialogContent>
        <Typography component="h3" sx={{ fontWeight: 600, mb: 1 }}>Keyboard shortcuts</Typography>
        <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 1, m: 0 }}>
          {KEYS.map(([name, keys]) => (
            <React.Fragment key={name}>
              <dt>{name}</dt>
              <Box component="dd" sx={{ m: 0, color: "text.secondary" }}>{keys}</Box>
            </React.Fragment>
          ))}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>On a Mac, use ⌘ in place of Ctrl.</Typography>
        {FACTS.map(([name, text]) => (
          <Box key={name} sx={{ mt: 2.5 }}>
            <Typography component="h3" sx={{ fontWeight: 600 }}>{name}</Typography>
            <Typography color="text.secondary">{text}</Typography>
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="contained" onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
}

export default HelpDialog;
