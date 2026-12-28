import React from "react";
import HistoryIcon from "@mui/icons-material/History";
import SearchIcon from "@mui/icons-material/Search";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";

const KEYS = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

// While the box is empty, it offers the last searches. A search is remembered
// on Enter and when the box is left.
function SearchBar({ value, onChange, recent, inputRef, autoFocus = false, hasHint = true }) {
  return (
    <Autocomplete
      freeSolo
      fullWidth
      openOnFocus
      clearOnBlur={false}
      options={value.trim() ? [] : recent.items}
      filterOptions={(options) => options}
      value={null}
      inputValue={value}
      onInputChange={(event, next, reason) => ["input", "clear"].includes(reason) && onChange(next)}
      onChange={(event, chosen) => {
        if (!chosen) return;
        onChange(chosen);
        recent.remember(chosen);
      }}
      onBlur={() => recent.remember(value)}
      clearText="Clear search"
      renderOption={({ key, ...props }, option) => (
        <Box component="li" key={key} {...props} sx={{ gap: 1.5 }}>
          <HistoryIcon fontSize="small" color="action" />
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{option}</Box>
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          size="small"
          placeholder="Search notes"
          autoFocus={autoFocus}
          inputRef={inputRef}
          onKeyDown={(event) => event.key === "Escape" && value && onChange("")}
          slotProps={{
            input: {
              ...params.InputProps,
              startAdornment: <InputAdornment position="start" sx={{ ml: 0.75 }}><SearchIcon fontSize="small" /></InputAdornment>,
              endAdornment: value ? params.InputProps.endAdornment : hasHint && (
                <Box component="kbd" aria-hidden="true" sx={{ display: { xs: "none", sm: "block" }, flexShrink: 0, px: 1, mr: 0.5, border: 1, borderColor: "divider", borderRadius: 0.75, bgcolor: "ui.card", color: "text.secondary", font: "inherit", fontSize: "0.8125rem" }}>
                  {KEYS}
                </Box>
              ),
              sx: { height: 42, bgcolor: "background.default" },
            },
            htmlInput: { ...params.inputProps, "aria-label": "Search notes", "aria-keyshortcuts": "Control+K Meta+K", enterKeyHint: "search" },
          }}
        />
      )}
    />
  );
}

export default SearchBar;
