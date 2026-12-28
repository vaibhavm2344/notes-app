import React, { useState } from "react";
import ArrowIcon from "@mui/icons-material/ChevronRight";
import MoreIcon from "@mui/icons-material/MoreHoriz";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { NavLink } from "react-router-dom";
import { TOUCH, TOUCH_SIZE } from "../tokens";

const ARROW = 28;

// One line of the sidebar: a page, a folder or a label. `menu` lists
// [name, action] pairs, which the "…" button and a right-click open. On touch
// screens that button is always there; elsewhere it takes the count's place
// while the line is pointed at or in use. `fold` is { isOpen, toggle } for a
// folder with others inside, and `hasArrow` keeps room for its arrow.
function FolderItem({ to, icon, name, fullName = name, count = 0, depth = 0, hasArrow = false, fold, menu = [], onClick }) {
  const [anchor, setAnchor] = useState(null);
  const hasMenu = menu.length > 0;
  const start = depth * 16;

  return (
    <ListItem
      disablePadding
      onContextMenu={
        hasMenu
          ? (event) => {
              event.preventDefault();
              setAnchor(event.currentTarget);
            }
          : undefined
      }
      sx={{
        position: "relative",
        "@media (hover: hover)": {
          "& .item-more": { opacity: anchor ? 1 : 0 },
          "&:hover .item-more, &:focus-within .item-more": { opacity: 1 },
          ...(hasMenu && { "&:hover .item-count, &:focus-within .item-count": { opacity: 0 } }),
        },
        "@media (hover: none)": hasMenu && { "& .item-count": { mr: 5 } },
      }}
    >
      <ListItemButton
        component={NavLink}
        to={to}
        end
        onClick={onClick}
        aria-label={count > 0 ? `${fullName}, ${count} ${count === 1 ? "note" : "notes"}` : fullName}
        sx={{
          gap: 1.5, minHeight: 38, [TOUCH]: { minHeight: TOUCH_SIZE, ...(hasArrow && { pl: `${start + TOUCH_SIZE}px` }) }, py: 0.5, pl: `${start + (hasArrow ? ARROW : 10)}px`, pr: 1.25, borderRadius: 1,
          "& svg": { fontSize: 20, color: "text.secondary" },
          "&.active": { bgcolor: "ui.accent", color: "primary.main", "& svg, & .item-count": { color: "inherit" }, "& .MuiTypography-root": { fontWeight: 600 } },
        }}
      >
        <Box component="span" sx={{ display: "grid", placeItems: "center", width: 20, flexShrink: 0 }}>{icon}</Box>
        <ListItemText primary={name} slotProps={{ primary: { noWrap: true, sx: { fontSize: "0.9375rem", fontWeight: 500 } } }} />
        {/* Drawn with CSS, because the label above says the number already. */}
        {count > 0 && (
          <Box component="span" data-count={count} className="item-count" sx={{ fontSize: "0.8125rem", color: "text.secondary", "&::after": { content: "attr(data-count)" } }} />
        )}
      </ListItemButton>
      {fold && (
        <IconButton
          size="small"
          aria-label={`Folders inside ${fullName}`}
          aria-expanded={fold.isOpen}
          onClick={fold.toggle}
          sx={{ position: "absolute", left: start, width: ARROW, height: ARROW, p: 0 }}
        >
          <ArrowIcon sx={{ fontSize: 18, transform: fold.isOpen ? "rotate(90deg)" : "none", transition: "transform 150ms" }} />
        </IconButton>
      )}
      {hasMenu && (
        <>
          <IconButton
            className="item-more"
            size="small"
            aria-label={`Options for ${fullName}`}
            aria-haspopup="menu"
            aria-expanded={Boolean(anchor)}
            onClick={(event) => setAnchor(event.currentTarget)}
            sx={{ position: "absolute", right: { xs: 0, md: 4 }, width: 30, height: 30 }}
          >
            <MoreIcon fontSize="small" />
          </IconButton>
          <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
            {menu.map(([label, action]) => (
              <MenuItem
                key={label}
                onClick={() => {
                  setAnchor(null);
                  action();
                }}
              >
                {label}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </ListItem>
  );
}

export default FolderItem;
