import React, { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Typography from "@mui/material/Typography";
import { useNewLabel } from "../hooks/useNewLabel";
import NewLabelForm from "./NewLabelForm";

// `onSave` gets the chosen label IDs, and throws if they could not be saved.
function NoteLabelsDialog({ labelIds = [], open, labels, onClose, onCreateLabel, onSave }) {
  const [chosen, setChosen] = useState(() => new Set(labelIds));
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function toggle(id) {
    setChosen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const newLabel = useNewLabel(async (label) => {
    const created = await onCreateLabel(label);
    setChosen((prev) => new Set(prev).add(created.id));
    return created;
  });

  async function save() {
    const typed = await newLabel.commit();
    if (typed === false) return;
    setSaving(true);
    setError("");
    try {
      // Leaves out labels that were deleted while this was open.
      const ids = labels.map((l) => l.id).filter((id) => chosen.has(id));
      await onSave(typed ? [...ids, typed.id] : ids);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="note-labels-title">
      <DialogTitle id="note-labels-title" sx={{ fontWeight: 700 }}>Labels for this note</DialogTitle>
      <DialogContent>
        {labels.length === 0 && <Typography color="text.secondary">You have no labels yet. Add your first one.</Typography>}
        <FormGroup>
          {labels.map((label) => (
            <FormControlLabel
              key={label.id}
              label={label.name}
              sx={{ overflowWrap: "anywhere" }}
              control={<Checkbox checked={chosen.has(label.id)} onChange={() => toggle(label.id)} />}
            />
          ))}
        </FormGroup>
        <NewLabelForm newLabel={newLabel} />
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose} disabled={isSaving}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={isSaving || newLabel.isSaving}>Save labels</Button>
      </DialogActions>
    </Dialog>
  );
}

export default NoteLabelsDialog;
