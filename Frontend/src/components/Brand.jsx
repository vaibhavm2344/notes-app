import React from "react";
import Box from "@mui/material/Box";

function Brand({ size = 28 }) {
  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 1.25, fontWeight: 700, fontSize: "1.375rem" }}
    >
      <img src="/favicon.svg" alt="" width={size} height={size} />
      Notes
    </Box>
  );
}

export default Brand;
