import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import AppRoutes from "./components/AppRoutes";
import { appearance, localization } from "./clerkTheme";
import theme from "./theme";
import "./styles.css";

// This kind of router can hold a page back until its text is saved.
const router = createBrowserRouter([{ path: "*", element: <AppRoutes /> }]);

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

ReactDOM.createRoot(document.getElementById("root")).render(
  <ThemeProvider theme={theme} defaultMode="system">
    <CssBaseline enableColorScheme />
    <ClerkProvider
      publishableKey={publishableKey}
      appearance={appearance}
      localization={localization}
    >
      <RouterProvider router={router} />
    </ClerkProvider>
  </ThemeProvider>
);
