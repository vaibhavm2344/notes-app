import React, { useState } from "react";
import FilterIcon from "@mui/icons-material/FilterListOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import { countFilters, NO_FILTERS } from "../filters";

function FilterMenu({ filters, canIncludeArchive, onChange }) {
  const [anchor, setAnchor] = useState(null);
  const count = countFilters(filters);
  const set = (change) => onChange({ ...filters, ...change });
  const day = (name, label, limits) => (
    <TextField
      type="date"
      size="small"
      label={label}
      value={filters[name]}
      onChange={(event) => set({ [name]: event.target.value })}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: limits }}
    />
  );

  return (
    <>
      <Button
        variant={count > 0 ? "contained" : "outlined"}
        startIcon={<FilterIcon />}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={count > 0 ? undefined : { bgcolor: "background.paper" }}
      >
        {count > 0 ? `Filter (${count})` : "Filter"}
      </Button>
      <Popover
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Filter notes" } }}
      >
        <Box sx={{ display: "grid", gap: 2, p: 2, width: 280 }}>
          {day("from", "Created from", { max: filters.to || undefined })}
          {day("to", "Created up to", { min: filters.from || undefined })}
          {canIncludeArchive && (
            <FormControlLabel
              label="Include archived notes"
              control={<Checkbox checked={filters.withArchive} onChange={(event) => set({ withArchive: event.target.checked })} />}
            />
          )}
          <Box sx={{ display: "flex", justifyContent: "space-between" }}>
            <Button color="inherit" disabled={count === 0} onClick={() => onChange(NO_FILTERS)}>Clear filters</Button>
            <Button variant="contained" onClick={() => setAnchor(null)}>Done</Button>
          </Box>
        </Box>
      </Popover>
    </>
  );
}

export default FilterMenu;
