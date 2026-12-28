import React from "react";
import NoteAltIcon from "@mui/icons-material/NoteAlt";
import { SignIn } from "@clerk/clerk-react";

function Login() {
  return (
    <div className="auth-page">
      <header className="auth-header">
        <h1>
          <NoteAltIcon style={{ verticalAlign: "middle", marginRight: 8 }} />
          Notes
        </h1>
      </header>

      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-card-header">
            <div className="auth-icon-badge">
              <NoteAltIcon style={{ fontSize: 32, color: "#fff" }} />
            </div>
            <h2>Welcome Back</h2>
            <p>Sign in to access your notes</p>
          </div>

          <SignIn
            routing="path"
            path="/login"
            signUpUrl="/register"
            afterSignInUrl="/"
            appearance={{
              variables: { colorPrimary: "#f5ba13" },
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default Login;
