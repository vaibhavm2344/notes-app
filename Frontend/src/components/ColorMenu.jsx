import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import ColorPicker from "./ColorPicker";
import NotePopover from "./NotePopover";

// Applies each choice at once. `onChange` throws if it was not saved. Give it a
// new `key` for every opening.
function ColorMenu({ at, color: initial = "none", onClose, onChange }) {
  const [color, setColor] = useState(initial);
  const [error, setError] = useState("");

  async function choose(next) {
    const previous = color;
    setColor(next);
    setError("");
    try {
      await onChange(next);
    } catch (err) {
      setColor(previous);
      setError(err.message);
    }
  }

  return (
    <NotePopover at={at} title="Note color" titleId="note-color-title" onClose={onClose}>
      {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
      <ColorPicker value={color} onChange={choose} />
    </NotePopover>
  );
}

export default ColorMenu;
