import React from "react";
import Box from "@mui/material/Box";

function NotesList({ name, isCompact, children }) {
  return (
    <Box component="ul" aria-label={name} sx={{ display: "grid", gap: isCompact ? 0.5 : 1, listStyle: "none", m: 0, p: 0 }}>
      {children}
    </Box>
  );
}

export default NotesList;
