import React from "react";
import AddIcon from "@mui/icons-material/Add";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import ExpandIcon from "@mui/icons-material/ExpandMore";
import FolderIcon from "@mui/icons-material/FolderOutlined";
import HelpIcon from "@mui/icons-material/HelpOutlineOutlined";
import NotesIcon from "@mui/icons-material/DescriptionOutlined";
import PinIcon from "@mui/icons-material/PushPinOutlined";
import SettingsIcon from "@mui/icons-material/SettingsOutlined";
import TemplateIcon from "@mui/icons-material/DashboardCustomizeOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useMatch } from "react-router-dom";
import { insideOf, unfolded } from "../folders";
import { usePreference, useStoredSet } from "../preferences";
import { besideEdge, SIZES, TOUCH, TOUCH_SIZE } from "../tokens";
import AccountMenu from "./AccountMenu";
import Brand from "./Brand";
import FolderItem from "./FolderItem";
import { Dot } from "./LabelChip";

const listStyle = { display: "grid", gap: 0.25 };

// A list that can be folded away. `kind` is "folder" or "label".
function Section({ title, kind, status, isEmpty, onRetry, onAdd, children }) {
  const [shown, setShown] = usePreference(`notes.sidebar.${kind}s`, ["open", "closed"], "open");
  const isOpen = shown === "open";
  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center" }}>
        <Typography component="h2" sx={{ flex: 1 }}>
          <ButtonBase
            aria-expanded={isOpen}
            onClick={() => setShown(isOpen ? "closed" : "open")}
            sx={{ gap: 0.5, pl: 1.25, pr: 1, py: 0.75, [TOUCH]: { minHeight: TOUCH_SIZE }, borderRadius: 1, font: "inherit", fontSize: "0.8125rem", fontWeight: 600, color: "text.secondary" }}
          >
            {title}
            <ExpandIcon sx={{ fontSize: 18, transform: isOpen ? "none" : "rotate(-90deg)", transition: "transform 150ms" }} />
          </ButtonBase>
        </Typography>
        <Tooltip title={`New ${kind}`}>
          <IconButton size="small" aria-label={`New ${kind}`} onClick={onAdd} sx={{ mr: 0.5, width: 30, height: 30 }}>
            <AddIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      {isOpen && <List disablePadding aria-label={title} sx={listStyle}>{children}</List>}
      {isOpen && status === "error" && (
        <Box sx={{ px: 1.25 }}>
          <Typography variant="body2" color="text.secondary">Could not load your {kind}s.</Typography>
          <Button size="small" onClick={onRetry} sx={{ ml: -0.75 }}>Try again</Button>
        </Box>
      )}
      {isOpen && status === "ready" && isEmpty && (
        <Typography variant="body2" color="text.secondary" sx={{ px: 1.25, pb: 0.5 }}>
          {kind === "folder" ? "Group notes by subject or project." : "Mark notes that belong together."}
        </Typography>
      )}
    </Box>
  );
}

// `edit` opens the dialogs for folders and labels: edit(kind, item, extra).
function Navigation({ userId, labels, folders, counts, edit, onNavigate, onTemplates, onSettings, onHelp }) {
  const [folded, toggleFolded] = useStoredSet("notes.sidebar.folded");
  const currentId = useMatch("/folder/:id")?.params.id;
  const tree = unfolded(folders.folders, folded, currentId);
  const hasTree = tree.some((f) => f.hasInside); // Otherwise no room for arrows is needed.
  const inFolder = (folder) => {
    let sum = 0;
    for (const id of insideOf(folders.folders, folder.id)) sum += counts?.folders?.[id] ?? 0;
    return sum;
  };
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100%", px: 1.25 }}>
      <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0, height: SIZES.header, px: 1.25 }}>
        <Brand />
      </Box>
      <Box component="nav" aria-label="Main" sx={{ flex: 1, pb: 2 }}>
        <List disablePadding sx={listStyle}>
          <FolderItem to="/" name="All notes" icon={<NotesIcon />} count={counts?.active} onClick={onNavigate} />
          <FolderItem to="/pinned" name="Pinned" icon={<PinIcon />} count={counts?.pinned} onClick={onNavigate} />
          <FolderItem to="/archive" name="Archive" icon={<ArchiveIcon />} onClick={onNavigate} />
          <FolderItem to="/trash" name="Trash" icon={<DeleteIcon />} onClick={onNavigate} />
        </List>

        <Section title="Folders" kind="folder" status={folders.status} isEmpty={folders.folders.length === 0} onRetry={folders.reload} onAdd={() => edit("folder")}>
          {tree.map((folder) => (
            <FolderItem
              key={folder.id}
              to={`/folder/${folder.id}`}
              icon={<FolderIcon />}
              name={folder.name}
              fullName={folder.fullName}
              depth={folder.depth}
              hasArrow={hasTree}
              fold={folder.hasInside ? { isOpen: folder.isOpen, toggle: () => toggleFolded(folder.id) } : null}
              count={inFolder(folder)}
              onClick={onNavigate}
              menu={[
                ["Edit folder", () => edit("folder", folder)],
                ["New folder inside", () => edit("folder", null, folder.id)],
                ["Delete folder", () => edit("delete-folder", folder)],
              ]}
            />
          ))}
        </Section>

        <Section title="Labels" kind="label" status={labels.status} isEmpty={labels.labels.length === 0} onRetry={labels.reload} onAdd={() => edit("label")}>
          {labels.labels.map((label) => (
            <FolderItem
              key={label.id}
              to={`/label/${label.id}`}
              icon={<Dot color={label.color} size={10} />}
              name={label.name}
              count={counts?.labels?.[label.id]}
              onClick={onNavigate}
              menu={[
                ["Edit label", () => edit("label", label)],
                ["Delete label", () => edit("delete-label", label)],
              ]}
            />
          ))}
        </Section>

        {onTemplates && (
          <Button color="inherit" startIcon={<TemplateIcon />} aria-haspopup="dialog" onClick={onTemplates} sx={{ mt: 2, px: 1.25, fontWeight: 500 }}>
            Start from a template
          </Button>
        )}
      </Box>
      <Box
        sx={{
          position: "sticky", bottom: 0, display: "flex", alignItems: "center", gap: 0.25, pt: 1, pb: besideEdge("bottom", 8),
          borderTop: 1, borderColor: "divider", bgcolor: "background.paper",
        }}
      >
        <AccountMenu userId={userId} />
        <Tooltip title="Settings">
          <IconButton size="small" aria-label="Settings" aria-haspopup="dialog" onClick={onSettings} sx={{ width: 36, height: 36 }}><SettingsIcon fontSize="small" /></IconButton>
        </Tooltip>
        <Tooltip title="Help">
          <IconButton size="small" aria-label="Help" aria-haspopup="dialog" onClick={onHelp} sx={{ width: 36, height: 36 }}><HelpIcon fontSize="small" /></IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

// Always visible on wide screens; opened from the header's menu button below that.
function AppSidebar({ isOpen, onClose, edit, onTemplates, onSettings, onHelp, ...lists }) {
  const andClose = (action) => (...args) => {
    onClose();
    action(...args);
  };
  return (
    <>
      <Box
        component="aside"
        aria-label="Sidebar"
        sx={{
          display: { xs: "none", md: "block" }, flex: `0 0 ${SIZES.sidebar}px`, minWidth: 0, position: "sticky", top: 0, alignSelf: "flex-start",
          height: "100dvh", overflowY: "auto", borderRight: 1, borderColor: "divider", bgcolor: "background.paper",
        }}
      >
        <Navigation {...lists} edit={edit} onSettings={onSettings} onHelp={onHelp} />
      </Box>
      <Drawer
        open={isOpen}
        onClose={onClose}
        sx={{ display: { md: "none" } }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Menu", sx: { width: 290, maxWidth: "88vw", borderRadius: 0 } } }}
      >
        <Navigation
          {...lists}
          edit={andClose(edit)}
          onNavigate={onClose}
          onTemplates={andClose(onTemplates)}
          onSettings={andClose(onSettings)}
          onHelp={andClose(onHelp)}
        />
      </Drawer>
    </>
  );
}

export default AppSidebar;
