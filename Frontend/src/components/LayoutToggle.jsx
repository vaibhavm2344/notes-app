import React from "react";
import GridViewIcon from "@mui/icons-material/GridViewOutlined";
import ViewListIcon from "@mui/icons-material/ViewListOutlined";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { TOUCH, TOUCH_SIZE } from "../tokens";

function LayoutToggle({ value, onChange }) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      onChange={(event, next) => next && onChange(next)}
      aria-label="Layout"
      sx={{ height: 40, [TOUCH]: { height: TOUCH_SIZE }, bgcolor: "ui.card" }}
    >
      <ToggleButton value="grid" aria-label="Grid" title="Grid"><GridViewIcon fontSize="small" /></ToggleButton>
      <ToggleButton value="list" aria-label="List" title="List"><ViewListIcon fontSize="small" /></ToggleButton>
    </ToggleButtonGroup>
  );
}

export default LayoutToggle;
