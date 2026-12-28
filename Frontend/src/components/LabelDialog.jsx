import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { COLORS } from "../colors";
import { Dot } from "./LabelChip";

// Makes a label, or changes `label` if there is one. `onSave` gets
// { name, color } and throws if it could not be saved.
function LabelDialog({ open, label, onClose, onSave }) {
  const [name, setName] = useState(label?.name ?? "");
  const [color, setColor] = useState(label?.color ?? "none");
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    if (isSaving) return;
    setSaving(true);
    setError("");
    try {
      await onSave({ name, color });
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="label-title">
      <form noValidate onSubmit={save}>
        <DialogTitle id="label-title">{label ? "Edit label" : "New label"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2 }}>
          <TextField autoFocus margin="dense" label="Name" value={name} onChange={(event) => setName(event.target.value)} />
          <TextField
            select
            label="Color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            slotProps={{ select: { SelectDisplayProps: { style: { display: "flex", alignItems: "center", gap: 12 } } } }}
          >
            {Object.entries(COLORS).map(([key, { name: colorName }]) => (
              <MenuItem key={key} value={key} sx={{ gap: 1.5 }}>
                <Dot color={key} size={12} />
                {colorName}
              </MenuItem>
            ))}
          </TextField>
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button color="inherit" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!name.trim() || isSaving}>{label ? "Save label" : "Add label"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default LabelDialog;
