import React from "react";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import LabelIcon from "@mui/icons-material/Label";
import NotesIcon from "@mui/icons-material/StickyNote2Outlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { NavLink } from "react-router-dom";
import { dotColor } from "../colors";

const WIDTH = 240;

function NavItem({ to, icon, children, onClick }) {
  return (
    <ListItem disablePadding>
      <ListItemButton
        component={NavLink}
        to={to}
        end
        onClick={onClick}
        sx={{
          borderRadius: 1,
          "&.active": {
            bgcolor: "primary.main",
            color: "primary.contrastText",
            "& .MuiListItemIcon-root": { color: "inherit" },
          },
        }}
      >
        <ListItemIcon sx={{ minWidth: 40 }}>{icon}</ListItemIcon>
        <ListItemText primary={children} slotProps={{ primary: { noWrap: true, sx: { fontWeight: 600 } } }} />
      </ListItemButton>
    </ListItem>
  );
}

function Navigation({ labels, labelStatus, onRetry, onEditLabels, onNavigate }) {
  return (
    <Box component="nav" aria-label="Main" sx={{ p: 1.5 }}>
      <List disablePadding sx={{ display: "grid", gap: 0.5 }}>
        <NavItem to="/" icon={<NotesIcon />} onClick={onNavigate}>Notes</NavItem>
        <NavItem to="/archive" icon={<ArchiveIcon />} onClick={onNavigate}>Archive</NavItem>
        <NavItem to="/trash" icon={<DeleteIcon />} onClick={onNavigate}>Trash</NavItem>
      </List>

      <Typography id="labels-heading" component="h2" sx={{ fontWeight: 700, px: 2, mt: 3, mb: 0.5 }}>
        Labels
      </Typography>
      <List disablePadding aria-labelledby="labels-heading" sx={{ display: "grid", gap: 0.5 }}>
        {labels.map((label) => (
          <NavItem
            key={label.id}
            to={`/label/${label.id}`}
            icon={<LabelIcon sx={{ color: dotColor(label.color) }} />}
            onClick={onNavigate}
          >
            {label.name}
          </NavItem>
        ))}
      </List>
      {labelStatus === "error" ? (
        <Box sx={{ px: 2 }}>
          <Typography variant="body2" color="text.secondary">Could not load your labels.</Typography>
          <Button size="small" onClick={onRetry} sx={{ ml: -0.75 }}>Try again</Button>
        </Box>
      ) : (
        <Button color="inherit" startIcon={<EditIcon />} onClick={onEditLabels} sx={{ px: 2, mt: 0.5 }}>
          {labels.length > 0 ? "Edit labels" : "Add a label"}
        </Button>
      )}
    </Box>
  );
}

// Always visible on wide screens; opened from the header's menu button below that.
function Sidebar({ isOpen, onClose, ...navigation }) {
  return (
    <>
      <Box
        sx={{
          display: { xs: "none", md: "block" }, flex: `0 0 ${WIDTH}px`, position: "sticky", top: 65,
          alignSelf: "flex-start", height: "calc(100vh - 65px)", overflowY: "auto",
          borderRight: 1, borderColor: "divider", bgcolor: "background.paper",
        }}
      >
        <Navigation {...navigation} />
      </Box>
      <Drawer
        open={isOpen}
        onClose={onClose}
        sx={{ display: { md: "none" } }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Menu", sx: { width: 280 } } }}
      >
        <Navigation {...navigation} onNavigate={onClose} />
      </Drawer>
    </>
  );
}

export default Sidebar;
