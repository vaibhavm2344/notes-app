import React, { useState } from "react";
import FilterIcon from "@mui/icons-material/FilterListOutlined";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import { countFilters, NO_FILTERS, TYPES } from "../filters";

// All filters work together. `place` is where the list is, so choices that make
// no sense there are left out. `isCompact` shows an icon only, for phones, and
// `children` goes above the filters.
function FilterMenu({ filters, place, labels, folders, isCompact = false, onChange, children }) {
  const [anchor, setAnchor] = useState(null);
  const count = countFilters(filters);
  const set = (change) => onChange({ ...filters, ...change });
  const choice = (name, label, options, props) => (
    <TextField select size="small" label={label} value={filters[name]} onChange={(event) => set({ [name]: event.target.value })} {...props}>
      {options.map(([value, text]) => <MenuItem key={value} value={value} sx={{ whiteSpace: "normal" }}>{text}</MenuItem>)}
    </TextField>
  );
  const day = (name, label, limits) => (
    <TextField
      type="date"
      size="small"
      label={label}
      value={filters[name]}
      onChange={(event) => set({ [name]: event.target.value })}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: limits }}
      sx={{ minWidth: 0 }}
    />
  );
  const tick = (name, label) => (
    <FormControlLabel label={label} control={<Checkbox size="small" checked={filters[name]} onChange={(event) => set({ [name]: event.target.checked })} />} />
  );
  const opener = { "aria-haspopup": "dialog", "aria-expanded": Boolean(anchor), onClick: (event) => setAnchor(event.currentTarget) };

  return (
    <>
      {isCompact ? (
        <IconButton color="inherit" aria-label={count > 0 ? `Sort, filter and view (${count})` : "Sort, filter and view"} {...opener}>
          <Badge badgeContent={count || null} color="primary"><FilterIcon /></Badge>
        </IconButton>
      ) : (
        <Button
          variant="outlined"
          startIcon={<FilterIcon />}
          {...opener}
          sx={count > 0 ? { bgcolor: "ui.accent", borderColor: "primary.main", color: "primary.main" } : { bgcolor: "ui.card" }}
        >
          {count > 0 ? `Filter (${count})` : "Filter"}
        </Button>
      )}
      <Popover
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Filter notes", sx: { mt: 0.5 } } }}
      >
        <Box sx={{ display: "grid", gap: 2, p: 2, width: 348, maxWidth: "100%" }}>
          {children}
          {!place.folderId && folders.length > 0 &&
            choice("folder", "Folder", [["", "Any folder"], ...folders.map((f) => [f.id, f.fullName])], {
              slotProps: { select: { displayEmpty: true }, inputLabel: { shrink: true } },
            })}
          {labels.length > 0 && (
            <TextField
              select
              size="small"
              label="Has all these labels"
              value={filters.labels}
              onChange={(event) => set({ labels: event.target.value })}
              slotProps={{ select: { multiple: true, renderValue: (ids) => labels.filter((l) => ids.includes(l.id)).map((l) => l.name).join(", ") } }}
            >
              {labels.map((label) => (
                <MenuItem key={label.id} value={label.id} sx={{ whiteSpace: "normal" }}>
                  <Checkbox size="small" checked={filters.labels.includes(label.id)} tabIndex={-1} sx={{ py: 0 }} />
                  {label.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          {choice("type", "Contains", [["", "Anything"], ...Object.entries(TYPES)], {
            slotProps: { select: { displayEmpty: true }, inputLabel: { shrink: true } },
          })}
          {choice("by", "Date", [["edited", "Last edited"], ["created", "Created"]])}
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
            {day("from", "From", { max: filters.to || undefined })}
            {day("to", "Up to", { min: filters.from || undefined })}
          </Box>
          <Box sx={{ display: "grid" }}>
            {tick("files", "Has attachments")}
            {place.view === "active" && tick("pinned", "Pinned only")}
            {place.view === "active" && tick("withArchive", "Include archived notes")}
          </Box>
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
