import React, { useState } from "react";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import { COLORS, dotColor } from "../colors";
import { useNewLabel } from "../hooks/useNewLabel";
import ConfirmDialog from "./ConfirmDialog";
import NewLabelForm from "./NewLabelForm";

const Dot = ({ color }) => (
  <Box component="span" sx={{ display: "block", width: 16, height: 16, borderRadius: "50%", bgcolor: dotColor(color) }} />
);

function LabelRow({ label, onUpdate, onDelete }) {
  const [name, setName] = useState(label.name);
  const [error, setError] = useState("");

  async function save(change) {
    setError("");
    try {
      await onUpdate(label.id, change);
    } catch (err) {
      setError(err.message);
    }
  }

  function saveName() {
    if (!name.trim()) setName(label.name); // An empty name means "never mind".
    else if (name.trim() !== label.name) save({ name });
  }

  return (
    <Box component="li" sx={{ mt: 1.5 }}>
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          saveName();
        }}
        sx={{ display: "flex", alignItems: "center", gap: 1 }}
      >
        <Select
          size="small"
          value={label.color}
          onChange={(event) => save({ color: event.target.value })}
          renderValue={(value) => <Dot color={value} />}
          SelectDisplayProps={{ "aria-label": `Color of ${label.name}: ${COLORS[label.color].name}` }}
        >
          {Object.entries(COLORS).map(([key, color]) => (
            <MenuItem key={key} value={key} sx={{ gap: 1.5 }}>
              <Dot color={key} />
              {color.name}
            </MenuItem>
          ))}
        </Select>
        <TextField
          fullWidth
          size="small"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={saveName}
          slotProps={{ htmlInput: { "aria-label": `Name of ${label.name}` } }}
        />
        <Tooltip title="Delete label">
          <IconButton aria-label={`Delete label: ${label.name}`} onClick={() => onDelete(label)}>
            <DeleteIcon />
          </IconButton>
        </Tooltip>
      </Box>
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
    </Box>
  );
}

function ManageLabelsDialog({ open, labels, onClose, onCreate, onUpdate, onDelete }) {
  // Kept while the question closes, so its text does not vanish early.
  const [deleting, setDeleting] = useState({ label: null, open: false, busy: false });
  const [error, setError] = useState("");
  const newLabel = useNewLabel(onCreate);

  async function finish() {
    if ((await newLabel.commit()) !== false) onClose();
  }

  async function confirmDelete() {
    setDeleting((prev) => ({ ...prev, busy: true }));
    setError("");
    try {
      await onDelete(deleting.label.id);
    } catch (err) {
      setError(err.message);
    }
    setDeleting((prev) => ({ ...prev, open: false, busy: false }));
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="labels-title">
        <DialogTitle id="labels-title" sx={{ fontWeight: 700 }}>Labels</DialogTitle>
        <DialogContent>
          <NewLabelForm newLabel={newLabel} />
          {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
          <Box component="ul" aria-label="Your labels" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {labels.map((label) => (
              <LabelRow
                key={label.id}
                label={label}
                onUpdate={onUpdate}
                onDelete={(l) => setDeleting({ label: l, open: true, busy: false })}
              />
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="contained" onClick={finish} disabled={newLabel.isSaving}>Done</Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={deleting.open}
        title="Delete this label?"
        text={`“${deleting.label?.name}” will be taken off all your notes. The notes themselves stay.`}
        confirmLabel={deleting.busy ? "Deleting…" : "Delete label"}
        isBusy={deleting.busy}
        onCancel={() => setDeleting((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmDelete}
      />
    </>
  );
}

export default ManageLabelsDialog;
