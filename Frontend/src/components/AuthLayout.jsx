import React from "react";
import Box from "@mui/material/Box";
import { besideEdge } from "../tokens";
import Brand from "./Brand";
import ThemeToggle from "./ThemeToggle";

// Page frame for sign-in and sign-up. Clerk's form brings its own card and
// headings, which change at each step, so none are added here.
function AuthLayout({ children }) {
  return (
    <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <Box component="header" sx={{ display: "flex", justifyContent: "flex-end", p: 1.5, pr: besideEdge("right", 12) }}>
        <ThemeToggle />
      </Box>
      <Box
        component="main"
        sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, px: 2, pt: { xs: 2, sm: 6 }, pb: 6 }}
      >
        <Brand size={36} />
        {children}
      </Box>
    </Box>
  );
}

export default AuthLayout;
