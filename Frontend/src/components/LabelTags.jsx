import React from "react";
import Box from "@mui/material/Box";
import { dotColor } from "../colors";

function LabelTags({ labels, max = Infinity }) {
  const hidden = labels.slice(max);
  return (
    <Box component="ul" aria-label="Labels on this note" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, listStyle: "none", p: 0, m: 0 }}>
      {labels.slice(0, max).map((label) => (
        <Box
          component="li"
          key={label.id}
          sx={{
            display: "inline-flex", alignItems: "center", gap: 0.75, maxWidth: "100%", px: 1, py: 0.125,
            border: 1, borderColor: "text.secondary", borderRadius: 1, fontSize: "0.9375rem",
          }}
        >
          <Box component="span" sx={{ flex: "0 0 auto", width: 9, height: 9, borderRadius: "50%", bgcolor: dotColor(label.color) }} />
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label.name}</Box>
        </Box>
      ))}
      {hidden.length > 0 && (
        <Box component="li" title={hidden.map((l) => l.name).join(", ")} sx={{ fontSize: "0.9375rem", py: 0.25 }}>
          and {hidden.length} more
        </Box>
      )}
    </Box>
  );
}

export default LabelTags;
