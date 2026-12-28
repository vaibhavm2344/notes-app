import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import AppRoutes from "./components/AppRoutes";
import { appearance, localization } from "./clerkTheme";
import "./styles.css";

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

ReactDOM.createRoot(document.getElementById("root")).render(
  <ClerkProvider
    publishableKey={publishableKey}
    appearance={appearance}
    localization={localization}
  >
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </ClerkProvider>
);
