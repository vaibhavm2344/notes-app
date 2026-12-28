import React from "react";
import NoteAltIcon from "@mui/icons-material/NoteAlt";

// Page frame for sign-in and sign-up. Clerk's form brings its own card and
// headings, which change at each step, so none are added here.
function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <header className="auth-header">
        <h1>
          <NoteAltIcon style={{ verticalAlign: "middle", marginRight: 8 }} />
          Notes
        </h1>
      </header>

      <main className="auth-container">
        <div className="auth-icon-badge">
          <NoteAltIcon style={{ fontSize: 32, color: "#fff" }} />
        </div>
        {children}
      </main>
    </div>
  );
}

export default AuthLayout;
