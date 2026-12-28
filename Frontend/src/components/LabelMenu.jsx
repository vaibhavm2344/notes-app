import React, { useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Typography from "@mui/material/Typography";
import { useNewLabel } from "../hooks/useNewLabel";
import LabelChip from "./LabelChip";
import NewLabelForm from "./NewLabelForm";
import NotePopover from "./NotePopover";

// Each tick is saved at once. `onChange` gets all chosen label IDs, and throws
// if they could not be saved. Give it a new `key` for every opening.
function LabelMenu({ at, labelIds = [], labels, onClose, onCreateLabel, onChange }) {
  const [chosen, setChosen] = useState(labelIds);
  const [error, setError] = useState("");
  const latest = useRef(labelIds);
  const saved = useRef(labelIds);
  const queue = useRef(Promise.resolve());

  function show(ids) {
    latest.current = ids;
    setChosen(ids);
  }

  // One after the other, so that the last tick wins.
  function apply(ids) {
    show(ids);
    setError("");
    queue.current = queue.current.then(async () => {
      try {
        await onChange(ids);
        saved.current = ids;
      } catch (err) {
        setError(err.message);
        show(saved.current);
      }
    });
    return queue.current;
  }

  const newLabel = useNewLabel(async (label) => {
    const created = await onCreateLabel(label);
    await apply([...latest.current, created.id]);
    return created;
  });

  // A name that was typed but not added still counts, unless Escape is pressed.
  async function finish(event, reason) {
    if (reason !== "escapeKeyDown" && (await newLabel.commit()) === false) return;
    onClose();
  }

  return (
    <NotePopover at={at} title="Labels" titleId="note-labels-title" onClose={finish}>
      {labels.length === 0 && <Typography variant="body2" color="text.secondary">You have no labels yet. Add your first one.</Typography>}
      <FormGroup>
        {labels.map((label) => (
          <FormControlLabel
            key={label.id}
            label={<LabelChip label={label} />}
            slotProps={{ typography: { sx: { minWidth: 0, display: "flex" } } }}
            control={
              <Checkbox
                size="small"
                checked={chosen.includes(label.id)}
                onChange={() => {
                  // Leaves out labels that were deleted in the meantime.
                  const ids = labels.map((l) => l.id).filter((id) => latest.current.includes(id) !== (id === label.id));
                  apply(ids);
                }}
              />
            }
          />
        ))}
      </FormGroup>
      <NewLabelForm newLabel={newLabel} />
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 1.5 }}>
        <Button variant="contained" size="small" onClick={finish} disabled={newLabel.isSaving}>Done</Button>
      </Box>
    </NotePopover>
  );
}

export default LabelMenu;
