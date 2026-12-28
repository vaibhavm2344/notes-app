import React from "react";
import Box from "@mui/material/Box";

function NotesGrid({ name, children }) {
  return (
    <Box
      component="ul"
      aria-label={name}
      sx={{ display: "grid", gap: { xs: 1.5, sm: 2 }, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 256px), 1fr))", listStyle: "none", m: 0, p: 0 }}
    >
      {children}
    </Box>
  );
}

export default NotesGrid;
