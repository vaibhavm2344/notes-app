import React, { useState } from "react";
import LogoutIcon from "@mui/icons-material/Logout";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import ListItemIcon from "@mui/material/ListItemIcon";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";
import { useClerk, useUser } from "@clerk/react";
import { forgetDrafts, listDrafts } from "../drafts";
import { visuallyHidden } from "../visuallyHidden";
import ConfirmDialog from "./ConfirmDialog";
import { forgetSearches } from "../hooks/useRecentSearches";

function AccountMenu({ userId }) {
  const { signOut } = useClerk();
  const { user } = useUser();
  const [anchor, setAnchor] = useState(null);
  const [isAsking, setAsking] = useState(false);
  const email = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || "";
  const name = user?.fullName || "";

  // Nothing of this person stays behind in the browser.
  function leave() {
    forgetSearches();
    forgetDrafts(userId);
    signOut();
  }

  if (!user) return null;
  return (
    <>
      <ButtonBase
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ flex: 1, minWidth: 0, justifyContent: "flex-start", gap: 1.25, p: 0.75, borderRadius: 1, fontFamily: "inherit", "&:hover": { bgcolor: "action.hover" } }}
      >
        <Avatar aria-hidden="true" sx={{ width: 34, height: 34, fontSize: "0.9375rem", fontWeight: 600, bgcolor: "ui.button", color: "ui.onButton" }}>
          {(name || email || "?")[0].toUpperCase()}
        </Avatar>
        <Typography component="span" noWrap sx={{ fontSize: "0.875rem", fontWeight: 500 }}>
          <Box component="span" sx={visuallyHidden}>Account: </Box>
          {name || email}
        </Typography>
      </ButtonBase>
      <Popover
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Account" } }}
      >
        <Box sx={{ px: 2, py: 1.5, minWidth: 220, maxWidth: 300 }}>
          {name && <Typography sx={{ fontWeight: 600 }}>{name}</Typography>}
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{email}</Typography>
        </Box>
        <Divider />
        <MenuList autoFocusItem aria-label="Account actions">
          <MenuItem
            onClick={() => {
              setAnchor(null);
              if (listDrafts(userId).length > 0) setAsking(true);
              else leave();
            }}
          >
            <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
            Sign out
          </MenuItem>
        </MenuList>
      </Popover>
      <ConfirmDialog
        open={isAsking}
        title="Sign out and lose unsaved text?"
        text="Some text you wrote was not saved yet and is only on this device. Signing out deletes it. To keep it, open the note first while you are online."
        confirmLabel="Sign out"
        onCancel={() => setAsking(false)}
        onConfirm={leave}
      />
    </>
  );
}

export default AccountMenu;
