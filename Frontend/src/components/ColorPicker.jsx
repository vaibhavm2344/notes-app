import React from "react";
import CheckIcon from "@mui/icons-material/Check";
import Box from "@mui/material/Box";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import { COLORS, surface } from "../colors";

function Swatch({ color, isChosen }) {
  return (
    <Box
      component="span"
      sx={[
        {
          display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: 1, color: "text.primary",
          border: isChosen ? "3px solid" : "1px solid", borderColor: isChosen ? "primary.main" : "text.secondary",
        },
        surface(color),
      ]}
    >
      {isChosen && <CheckIcon fontSize="small" />}
    </Box>
  );
}

function ColorPicker({ value, onChange, disabled }) {
  return (
    <RadioGroup
      aria-label="Color"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}
    >
      {Object.entries(COLORS).map(([key, { name }]) => (
        <FormControlLabel
          key={key}
          value={key}
          label={name}
          disabled={disabled}
          sx={{ mr: 0 }}
          control={<Radio icon={<Swatch color={key} />} checkedIcon={<Swatch color={key} isChosen />} />}
        />
      ))}
    </RadioGroup>
  );
}

export default ColorPicker;
