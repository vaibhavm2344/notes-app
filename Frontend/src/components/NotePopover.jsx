import React from "react";
import Box from "@mui/material/Box";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";

// A small panel next to the button that opened it. `at` is a position from
// placeBelow, because the button itself may go away when its note moves.
function NotePopover({ at, title, titleId, onClose, children }) {
  return (
    <Popover
      open={Boolean(at)}
      anchorReference="anchorPosition"
      anchorPosition={at ?? undefined}
      onClose={onClose}
      slotProps={{ paper: { role: "dialog", "aria-labelledby": titleId, sx: { width: 300, maxHeight: "min(480px, calc(100% - 32px))" } } }}
    >
      <Box sx={{ p: 2 }}>
        <Typography id={titleId} component="h2" sx={{ fontWeight: 600, mb: 0.5 }}>{title}</Typography>
        {children}
      </Box>
    </Popover>
  );
}

export default NotePopover;
