import React from "react";
import Box from "@mui/material/Box";

function NotesGrid({ name, isCompact, children }) {
  return (
    <Box
      component="ul"
      aria-label={name}
      sx={{ display: "grid", gap: isCompact ? 1.25 : { xs: 1.5, sm: 2 }, gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${isCompact ? 210 : 256}px), 1fr))`, listStyle: "none", m: 0, p: 0 }}
    >
      {children}
    </Box>
  );
}

export default NotesGrid;
