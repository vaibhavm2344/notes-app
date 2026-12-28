import React from "react";
import Box from "@mui/material/Box";
import { dotColor } from "../colors";

export const Dot = ({ color, size = 8 }) => (
  <Box component="span" sx={{ flex: "0 0 auto", width: size, height: size, borderRadius: "50%", bgcolor: dotColor(color) }} />
);

function LabelChip({ label }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minWidth: 0, color: "text.primary", fontWeight: 500 }}>
      <Dot color={label.color} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label.name}</Box>
    </Box>
  );
}

export default LabelChip;
