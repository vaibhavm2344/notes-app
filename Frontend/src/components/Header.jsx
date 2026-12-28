import React, { useState } from "react";
import ClearIcon from "@mui/icons-material/Clear";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import ListItemIcon from "@mui/material/ListItemIcon";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import OutlinedInput from "@mui/material/OutlinedInput";
import Popover from "@mui/material/Popover";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useClerk, useUser } from "@clerk/react";
import Brand from "./Brand";
import ThemeToggle from "./ThemeToggle";

function AccountMenu() {
  const { signOut } = useClerk();
  const { user } = useUser();
  const [anchor, setAnchor] = useState(null);
  const email = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || "";
  const name = user?.fullName || "";

  if (!user) return null;
  return (
    <>
      <Tooltip title="Account">
        <IconButton
          aria-label="Account"
          aria-haspopup="dialog"
          aria-expanded={Boolean(anchor)}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ p: 0.5 }}
        >
          <Avatar
            sx={{ width: 36, height: 36, fontSize: "1rem", fontWeight: 700, bgcolor: "primary.main", color: "primary.contrastText" }}
          >
            {(name || email || "?")[0].toUpperCase()}
          </Avatar>
        </IconButton>
      </Tooltip>
      <Popover
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Account" } }}
      >
        <Box sx={{ px: 2, py: 1.5, minWidth: 200, maxWidth: 300 }}>
          {name && <Typography sx={{ fontWeight: 700 }}>{name}</Typography>}
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {email}
          </Typography>
        </Box>
        <Divider />
        <MenuList autoFocusItem aria-label="Account actions">
          <MenuItem onClick={() => signOut()}>
            <ListItemIcon>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            Sign out
          </MenuItem>
        </MenuList>
      </Popover>
    </>
  );
}

function Header({ query, onQueryChange, onMenuOpen }) {
  return (
    <Box
      component="header"
      sx={{
        position: "sticky", top: 0, zIndex: "appBar", bgcolor: "background.paper",
        borderBottom: 1, borderColor: "divider",
      }}
    >
      <Container
        maxWidth={false}
        sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 3, rowGap: 1, py: 1.25 }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: { md: 216 } }}>
          <IconButton
            color="inherit"
            aria-label="Open menu"
            onClick={onMenuOpen}
            sx={{ display: { md: "none" }, ml: -1 }}
          >
            <MenuIcon />
          </IconButton>
          <Brand />
        </Box>
        {/* Below the logo row on phones, beside it on wider screens. */}
        <Box role="search" sx={{ order: { xs: 3, sm: 0 }, flex: { xs: "1 0 100%", sm: "1 1 0" }, maxWidth: { sm: 560 } }}>
          <OutlinedInput
            fullWidth
            size="small"
            placeholder="Search notes"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && onQueryChange("")}
            inputProps={{ "aria-label": "Search notes", enterKeyHint: "search" }}
            startAdornment={
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            }
            endAdornment={
              query && (
                <InputAdornment position="end">
                  <IconButton size="small" edge="end" aria-label="Clear search" onClick={() => onQueryChange("")}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              )
            }
          />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, ml: "auto" }}>
          <ThemeToggle />
          <AccountMenu />
        </Box>
      </Container>
    </Box>
  );
}

export default Header;
