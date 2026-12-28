import React from "react";
import GridViewIcon from "@mui/icons-material/GridViewOutlined";
import ViewListIcon from "@mui/icons-material/ViewListOutlined";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { SORTS } from "../notesView";

const plural = (count) => `${count} ${count === 1 ? "note" : "notes"}`;

function NotesToolbar({ title, total, isFiltered, filter, sort, onSortChange, view, onViewChange }) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, mt: 4, mb: 2 }}>
      <Box sx={{ mr: "auto" }}>
        <Typography variant="h1" sx={{ overflowWrap: "anywhere" }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary" role="status">
          {isFiltered ? `${plural(total)} found` : plural(total)}
        </Typography>
      </Box>
      {/* Kept together, so on phones both controls move to their own row. */}
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 1.5, width: { xs: "100%", sm: "auto" } }}>
        {filter}
        <Select
          size="small"
          value={sort}
          onChange={(event) => onSortChange(event.target.value)}
          inputProps={{ "aria-label": "Sort notes" }}
          sx={{ bgcolor: "background.paper", minWidth: 150 }}
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </Select>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={view}
          onChange={(event, next) => next && onViewChange(next)}
          aria-label="Layout"
          sx={{ bgcolor: "background.paper" }}
        >
          <ToggleButton value="grid" aria-label="Grid" title="Grid">
            <GridViewIcon />
          </ToggleButton>
          <ToggleButton value="list" aria-label="List" title="List">
            <ViewListIcon />
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>
    </Box>
  );
}

export default NotesToolbar;
