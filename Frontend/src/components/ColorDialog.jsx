import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import ColorPicker from "./ColorPicker";

// Applies each choice at once, so the card behind shows the result.
function ColorDialog({ note, open, onClose, onOrganize }) {
  const [color, setColor] = useState(note?.color ?? "none");
  const [error, setError] = useState("");

  async function choose(next) {
    const previous = color;
    setColor(next);
    setError("");
    try {
      await onOrganize(note, { color: next });
    } catch (err) {
      setColor(previous);
      setError(err.message);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="color-title">
      <DialogTitle id="color-title" sx={{ fontWeight: 700 }}>Note color</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        <ColorPicker value={color} onChange={choose} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="contained" onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
}

export default ColorDialog;
