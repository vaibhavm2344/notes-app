import React from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { TOUCH, TOUCH_SIZE } from "../tokens";
import { countFilters, NO_FILTERS, QUICK_FILTERS } from "../filters";

function Chip({ isOn, children, onClick }) {
  return (
    <ButtonBase
      aria-pressed={isOn}
      onClick={onClick}
      sx={{
        height: 34, [TOUCH]: { height: TOUCH_SIZE }, px: 1.75, borderRadius: 99, border: 1, fontSize: "0.875rem", fontWeight: 500, fontFamily: "inherit",
        borderColor: isOn ? "primary.main" : "divider", bgcolor: isOn ? "ui.accent" : "ui.card", color: isOn ? "primary.main" : "text.primary",
        "&:hover": { borderColor: "primary.main" },
      }}
    >
      {children}
    </ButtonBase>
  );
}

function QuickFilters({ filters, onChange }) {
  return (
    <Box role="group" aria-label="Quick filters" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
      <Chip isOn={countFilters(filters) === 0} onClick={() => onChange(NO_FILTERS)}>All</Chip>
      {QUICK_FILTERS.map(({ name, isOn, on, off }) => (
        <Chip key={name} isOn={isOn(filters)} onClick={() => onChange({ ...filters, ...(isOn(filters) ? off : on()) })}>
          {name}
        </Chip>
      ))}
    </Box>
  );
}

export default QuickFilters;
