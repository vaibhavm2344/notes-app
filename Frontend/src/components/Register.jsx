import React from "react";
import NoteAltIcon from "@mui/icons-material/NoteAlt";
import { SignUp } from "@clerk/clerk-react";

function Register() {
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
            <h2>Create Account</h2>
            <p>Join Notes to start capturing ideas</p>
          </div>
          <SignUp
            routing="path"
            path="/register"
            signInUrl="/login"
            afterSignUpUrl="/"
            appearance={{
              variables: { colorPrimary: "#f5ba13" },
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default Register;
