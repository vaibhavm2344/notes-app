import React, { useState } from "react";
import MoreIcon from "@mui/icons-material/MoreHoriz";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { NavLink } from "react-router-dom";

// One line of the sidebar: a page, a folder or a label. `menu` lists
// [name, action] pairs, which the "…" button and a right-click open. On touch
// screens that button is always there; elsewhere it takes the count's place
// while the line is pointed at or in use.
function FolderItem({ to, icon, name, fullName = name, count = 0, depth = 0, menu = [], onClick }) {
  const [anchor, setAnchor] = useState(null);
  const hasMenu = menu.length > 0;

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
        "@media (hover: none)": hasMenu && { "& .item-count": { mr: 4 } },
      }}
    >
      <ListItemButton
        component={NavLink}
        to={to}
        end
        onClick={onClick}
        aria-label={count > 0 ? `${fullName}, ${count} ${count === 1 ? "note" : "notes"}` : fullName}
        sx={{
          gap: 1.5, minHeight: 38, py: 0.5, pl: 1.25 + depth * 2.5, pr: 1.25, borderRadius: 1,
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
      {hasMenu && (
        <>
          <IconButton
            className="item-more"
            size="small"
            aria-label={`Options for ${fullName}`}
            aria-haspopup="menu"
            aria-expanded={Boolean(anchor)}
            onClick={(event) => setAnchor(event.currentTarget)}
            sx={{ position: "absolute", right: 4, width: 30, height: 30 }}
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
