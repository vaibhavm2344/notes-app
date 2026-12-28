import React from "react";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import FolderIcon from "@mui/icons-material/FolderOutlined";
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

function NavItem({ to, icon, depth = 0, name, children, onClick }) {
  return (
    <ListItem disablePadding>
      <ListItemButton
        component={NavLink}
        to={to}
        end
        onClick={onClick}
        aria-label={name}
        sx={{
          pl: 2 + depth * 1.5,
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

// A heading, its links, and a button to edit them. `kind` is "folder" or "label".
function Section({ title, kind, status, isEmpty, onRetry, onEdit, children }) {
  return (
    <>
      <Typography id={`${kind}s-heading`} component="h2" sx={{ fontWeight: 700, px: 2, mt: 3, mb: 0.5 }}>
        {title}
      </Typography>
      <List disablePadding aria-labelledby={`${kind}s-heading`} sx={{ display: "grid", gap: 0.5 }}>
        {children}
      </List>
      {status === "error" ? (
        <Box sx={{ px: 2 }}>
          <Typography variant="body2" color="text.secondary">Could not load your {kind}s.</Typography>
          <Button size="small" onClick={onRetry} sx={{ ml: -0.75 }}>Try again</Button>
        </Box>
      ) : (
        <Button color="inherit" startIcon={<EditIcon />} onClick={onEdit} sx={{ px: 2, mt: 0.5 }}>
          {isEmpty ? `Add a ${kind}` : `Edit ${kind}s`}
        </Button>
      )}
    </>
  );
}

function Navigation({ labels, folders, onEditLabels, onEditFolders, onNavigate }) {
  return (
    <Box component="nav" aria-label="Main" sx={{ p: 1.5 }}>
      <List disablePadding sx={{ display: "grid", gap: 0.5 }}>
        <NavItem to="/" icon={<NotesIcon />} onClick={onNavigate}>Notes</NavItem>
        <NavItem to="/archive" icon={<ArchiveIcon />} onClick={onNavigate}>Archive</NavItem>
        <NavItem to="/trash" icon={<DeleteIcon />} onClick={onNavigate}>Trash</NavItem>
      </List>

      <Section title="Folders" kind="folder" status={folders.status} isEmpty={folders.folders.length === 0} onRetry={folders.reload} onEdit={onEditFolders}>
        {folders.folders.map((folder) => (
          <NavItem key={folder.id} to={`/folder/${folder.id}`} depth={folder.depth} name={folder.fullName} icon={<FolderIcon />} onClick={onNavigate}>
            {folder.name}
          </NavItem>
        ))}
      </Section>

      <Section title="Labels" kind="label" status={labels.status} isEmpty={labels.labels.length === 0} onRetry={labels.reload} onEdit={onEditLabels}>
        {labels.labels.map((label) => (
          <NavItem
            key={label.id}
            to={`/label/${label.id}`}
            icon={<LabelIcon sx={{ color: dotColor(label.color) }} />}
            onClick={onNavigate}
          >
            {label.name}
          </NavItem>
        ))}
      </Section>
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
