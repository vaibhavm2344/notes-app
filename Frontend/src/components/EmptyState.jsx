import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

// Says why there is nothing here, and what to do about it. `action` is a button.
function EmptyState({ icon, title, action, children }) {
  return (
    <Box sx={{ display: "grid", justifyItems: "center", textAlign: "center", py: { xs: 6, sm: 10 }, px: 2 }}>
      <Box aria-hidden="true" sx={{ display: "grid", placeItems: "center", width: 56, height: 56, borderRadius: 2, bgcolor: "ui.accent", color: "primary.main", mb: 2 }}>
        {icon}
      </Box>
      <Typography component="h2" sx={{ fontSize: "1.125rem", fontWeight: 600, overflowWrap: "anywhere" }}>{title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 420 }}>{children}</Typography>
      {action && <Box sx={{ mt: 2.5 }}>{action}</Box>}
    </Box>
  );
}

export default EmptyState;
