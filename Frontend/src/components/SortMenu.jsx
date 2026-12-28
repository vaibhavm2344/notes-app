import React from "react";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import { SORTS } from "../notesView";
import { TOUCH, TOUCH_SIZE } from "../tokens";

function SortMenu({ value, onChange, ...props }) {
  return (
    <Select
      size="small"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      inputProps={{ "aria-label": "Sort notes" }}
      sx={{ bgcolor: "ui.card", minWidth: 160, height: 40, [TOUCH]: { height: TOUCH_SIZE }, fontSize: "0.9375rem", fontWeight: 500 }}
      {...props}
    >
      {Object.entries(SORTS).map(([key, name]) => (
        <MenuItem key={key} value={key}>{name}</MenuItem>
      ))}
    </Select>
  );
}

export default SortMenu;
