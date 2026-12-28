import React from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useColorScheme } from "@mui/material/styles";
import { SORTS } from "../notesView";

const THEMES = { system: "Same as this device", light: "Light", dark: "Dark" };
const LAYOUTS = { grid: "Grid", list: "List" };
const DENSITIES = { comfortable: "Comfortable", compact: "Compact, to see more notes" };

function SettingsDialog({ open, sort, onSortChange, layout, onLayoutChange, density, onDensityChange, recent, onClose }) {
  const { mode, setMode } = useColorScheme();
  const choice = (label, value, options, onChange) => (
    <TextField select label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {Object.entries(options).map(([key, name]) => <MenuItem key={key} value={key}>{name}</MenuItem>)}
    </TextField>
  );
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="settings-title">
      <DialogTitle id="settings-title">Settings</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2.5, "&&": { pt: 1 } }}>
        {choice("Theme", mode ?? "system", THEMES, setMode)}
        {choice("Order of notes", sort, SORTS, onSortChange)}
        {choice("Layout", layout, LAYOUTS, onLayoutChange)}
        {choice("Size of notes", density, DENSITIES, onDensityChange)}
        <Typography variant="body2" color="text.secondary">These settings are kept in this browser.</Typography>
        <Button variant="outlined" disabled={recent.items.length === 0} onClick={recent.clear}>
          {recent.items.length === 0 ? "No recent searches" : "Clear recent searches"}
        </Button>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="contained" onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
}

export default SettingsDialog;
