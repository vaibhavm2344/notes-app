import React from "react";
import NoteAltIcon from "@mui/icons-material/NoteAlt";
import LogoutIcon from "@mui/icons-material/Logout";
import { useClerk, useUser } from "@clerk/clerk-react";

function Header() {
  const { signOut } = useClerk();
  const { user } = useUser();

  const email =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    "";

  return (
    <header className="app-header">
      <h1>
        <NoteAltIcon style={{ verticalAlign: "middle", marginRight: 8 }} />
        Notes
      </h1>
      {user && (
        <div className="header-user">
          <span className="header-email">{email}</span>
          <button
            className="logout-btn"
            onClick={() => signOut()}
            title="Sign out"
          >
            <LogoutIcon style={{ fontSize: 20 }} />
            <span>Logout</span>
          </button>
        </div>
      )}
    </header>
  );
}

export default Header;
