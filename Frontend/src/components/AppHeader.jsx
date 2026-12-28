import React, { useEffect, useRef, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BackIcon from "@mui/icons-material/ArrowBack";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import TemplateIcon from "@mui/icons-material/DashboardCustomizeOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "../visuallyHidden";
import { besideEdge, SIZES } from "../tokens";
import SearchBar from "./SearchBar";
import ThemeToggle from "./ThemeToggle";

// On phones it holds the page's title, and the search box takes its place when
// asked for. `filter` is the phone's button for sorting and filtering.
function AppHeader({ isPhone, title, query, onQueryChange, recent, filter, canCreate, onMenuOpen, onNew, onTemplates }) {
  const search = useRef(null);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const isSearching = isPhone && (isSearchOpen || query !== "");

  useEffect(() => {
    function handleKey(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault(); // Browsers use it for their own search.
      setSearchOpen(true);
      search.current?.focus();
      search.current?.select();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const box = (props) => <SearchBar value={query} onChange={onQueryChange} recent={recent} inputRef={search} {...props} />;

  return (
    <Box
      component="header"
      sx={{
        position: "sticky", top: 0, zIndex: "appBar", display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1.5 },
        minHeight: { xs: 60, sm: SIZES.header }, pr: { xs: besideEdge("right", 8), sm: besideEdge("right", 16), md: besideEdge("right", SIZES.page) }, pl: { xs: besideEdge("left", 8), sm: besideEdge("left", 16), md: `${SIZES.page}px` }, bgcolor: "background.paper", borderBottom: 1, borderColor: "divider",
      }}
    >
      {isSearching ? (
        <>
          <Typography component="h1" sx={visuallyHidden}>{`Search in ${title}`}</Typography>
          <IconButton
            color="inherit"
            aria-label="Close search"
            onClick={() => {
              onQueryChange("");
              setSearchOpen(false);
            }}
          >
            <BackIcon />
          </IconButton>
          {box({ autoFocus: isSearchOpen, hasHint: false })}
          {filter}
        </>
      ) : (
        <>
          <IconButton color="inherit" aria-label="Open menu" onClick={onMenuOpen} sx={{ display: { md: "none" } }}>
            <MenuIcon />
          </IconButton>
          {isPhone ? (
            <>
              <Typography component="h1" noWrap sx={{ flex: 1, fontSize: "1.1875rem", fontWeight: 700 }}>{title}</Typography>
              <IconButton color="inherit" aria-label="Search notes" onClick={() => setSearchOpen(true)}><SearchIcon /></IconButton>
              {filter}
            </>
          ) : (
            <>
              <Box role="search" sx={{ flex: "1 1 0", minWidth: 0, maxWidth: 560 }}>{box()}</Box>
              <Box sx={{ ml: "auto" }}><ThemeToggle /></Box>
              {canCreate && (
                <>
                  <Button variant="outlined" startIcon={<TemplateIcon />} aria-haspopup="dialog" onClick={onTemplates}>Templates</Button>
                  <Button variant="contained" startIcon={<AddIcon />} onClick={onNew} sx={{ flexShrink: 0 }}>New note</Button>
                </>
              )}
            </>
          )}
        </>
      )}
    </Box>
  );
}

export default AppHeader;
