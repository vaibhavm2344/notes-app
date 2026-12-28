import React, { memo, useState } from "react";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import AttachIcon from "@mui/icons-material/AttachFile";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import DeleteForeverIcon from "@mui/icons-material/DeleteForeverOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import FolderIcon from "@mui/icons-material/FolderOutlined";
import LabelIcon from "@mui/icons-material/LabelOutlined";
import MoreIcon from "@mui/icons-material/MoreVert";
import PaletteIcon from "@mui/icons-material/PaletteOutlined";
import PinIcon from "@mui/icons-material/PushPinOutlined";
import PinnedIcon from "@mui/icons-material/PushPin";
import RestoreIcon from "@mui/icons-material/RestoreFromTrashOutlined";
import UnarchiveIcon from "@mui/icons-material/UnarchiveOutlined";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { fileUrl } from "../api";
import { surface } from "../colors";
import { timeLeft } from "../notesView";
import { placeBelow } from "../placeBelow";
import Highlight from "./Highlight";
import LabelChip from "./LabelChip";
import NotePreview from "./NotePreview";
import TimeAgo from "./TimeAgo";


// The server cuts the text around a match anywhere, 40 characters before it.
const fromWholeWord = (text) => text.slice(text.slice(0, 40).search(/\s/) + 1);

const clamp = (lines) => ({
  display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: String(lines), overflow: "hidden", overflowWrap: "anywhere",
});

// `name` is read out with the note's title, so the buttons can be told apart.
function Action({ tip, name = tip, title, icon, hover = "primary.main", ...props }) {
  return (
    <Tooltip title={tip}>
      <IconButton
        size="small"
        aria-label={title ? `${name} note: ${title}` : `${name} untitled note`}
        sx={{ width: 32, height: 32, color: "text.secondary", "& svg": { fontSize: 19 }, "&:hover": { color: hover } }}
        {...props}
      >
        {icon}
      </IconButton>
    </Tooltip>
  );
}

function Checklist({ done, total }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mt: 1.25, fontSize: "0.8125rem", color: "text.secondary" }}>
      <LinearProgress
        aria-hidden="true"
        variant="determinate"
        value={(done / total) * 100}
        sx={{ flex: 1, maxWidth: 240, height: 6, borderRadius: 3, bgcolor: "divider", "& .MuiLinearProgress-bar": { bgcolor: "ui.progress" } }}
      />
      {done} of {total} done
    </Box>
  );
}

// The quick buttons show while the card is pointed at or in use. Touch screens
// have no pointing, so there everything is in the menu, which is always shown.
const quickStyle = {
  "@media (hover: hover)": {
    "& .card-quick": { opacity: 0 },
    "&:hover .card-quick, &:focus-within .card-quick": { opacity: 1 },
  },
  "@media (hover: none)": { "& .card-quick": { display: "none" } },
};

function NoteCard({ note, labels, folderName = "", headingLevel = "h2", isList, isCompact, words, showArchived = false, actions }) {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [hasMenu, setHasMenu] = useState(false); // Made on first use.
  const title = note.title.trim();
  const isTrashed = Boolean(note.trashed_at);
  const noteLabels = labels.filter((label) => note.label_ids.includes(label.id));
  const labelsShown = isCompact && !isList ? 1 : 2;
  const hidden = noteLabels.slice(labelsShown);
  const files = note.file_count - (note.cover_id ? 1 : 0); // The photo is on the card.
  const lines = isCompact ? (isList ? 0 : 2) : isList ? 2 : 4; // Of the text.

  // Panels open next to the menu's button.
  const choose = (action) => () => {
    const at = placeBelow(menuAnchor);
    setMenuAnchor(null);
    action(note, at);
  };
  const item = (label, icon, action) => (
    <MenuItem onClick={choose(action)}>
      <ListItemIcon>{icon}</ListItemIcon>
      {label}
    </MenuItem>
  );

  // The folder and the files: above the last line, or in it where there is room.
  const place = { display: "flex", alignItems: "center", gap: 0.5, minWidth: 0, mb: isList ? 0 : 0.25 };
  const whereabouts = (
    <>
      {folderName && (
        <Box sx={place}>
          <FolderIcon titleAccess="Folder:" sx={{ fontSize: 16 }} />
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><Highlight text={folderName} words={words} /></Box>
        </Box>
      )}
      {files > 0 && (
        <Box sx={place}>
          <AttachIcon titleAccess="Attached:" sx={{ fontSize: 16 }} />
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{note.file_name}</Box>
          {files > 1 && <Box component="span" sx={{ flexShrink: 0 }}>and {files - 1} more</Box>}
        </Box>
      )}
    </>
  );

  return (
    <Paper
      component="li"
      variant="outlined"
      sx={[
        {
          position: "relative", display: "flex", flexDirection: "column", p: isCompact ? 1.5 : 2, pb: isCompact ? 0.5 : 1.25, borderRadius: 1.5, minHeight: isList ? 0 : { sm: isCompact ? 132 : 208 },
          transition: "border-color 120ms", "&:hover, &:focus-within": { borderColor: "ui.field" },
        },
        surface(note.color),
        quickStyle,
      ]}
    >
      {note.cover_id && !isList && (
        <Box
          component="img"
          src={fileUrl(note.cover_id)}
          alt="Photo in this note"
          loading="lazy"
          sx={{ display: "block", width: isCompact ? "calc(100% + 24px)" : "calc(100% + 32px)", height: isCompact ? 80 : 120, m: isCompact ? -1.5 : -2, mb: 1.5, objectFit: "cover", borderRadius: "11px 11px 0 0" }}
        />
      )}
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        {note.cover_id && isList && (
          <Box
            component="img"
            src={fileUrl(note.cover_id)}
            alt="Photo in this note"
            loading="lazy"
            sx={{ flexShrink: 0, width: isCompact ? 32 : 56, height: isCompact ? 32 : 56, mr: 0.5, objectFit: "cover", borderRadius: 1 }}
          />
        )}
        <Typography variant="h2" component={headingLevel} sx={{ flex: 1, minWidth: 0 }}>
          {/* The button's ::after covers the card, so all of it opens the note. */}
          <ButtonBase
            id={`note-${note.id}`}
            onClick={() => actions.open(note)}
            sx={{
              font: "inherit", textAlign: "left", color: title ? "text.primary" : "text.secondary",
              "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: 1.5 },
              "&.Mui-focusVisible": { outline: "none", "&::after": { outline: "3px solid", outlineColor: "primary.main", outlineOffset: 1 } },
            }}
          >
            <Box component="span" sx={clamp(isList ? 1 : 2)}>
              {title ? <Highlight text={title} words={words} /> : "Untitled"}
            </Box>
          </ButtonBase>
        </Typography>
        {!isTrashed && (
          <Box className={note.pinned ? undefined : "card-quick"} sx={{ position: "relative", zIndex: 1, mt: -0.75, mr: -1 }}>
            <Action
              tip={note.pinned ? "Unpin" : "Pin"}
              title={title}
              icon={note.pinned ? <PinnedIcon color="primary" /> : <PinIcon />}
              onClick={() => actions.togglePin(note)}
            />
          </Box>
        )}
      </Box>

      {note.match && lines > 0 ? (
        <Typography variant="body2" sx={{ mt: 0.75, ...clamp(lines) }}>
          …<Highlight text={fromWholeWord(note.match)} words={words} />
        </Typography>
      ) : lines === 0 ? null : note.preview_body ? (
        <NotePreview body={note.preview_body} words={words} height={{ 2: 42, 4: 96 }[lines]} />
      ) : (
        !note.cover_id && note.preview.trim() && (
          <Typography variant="body2" sx={{ mt: 0.75, whiteSpace: "pre-wrap", ...clamp(lines) }}>
            <Highlight text={note.preview} words={words} />
          </Typography>
        )
      )}
      {note.checklist && <Checklist {...note.checklist} />}

      <Box sx={{ mt: "auto", pt: isCompact ? 0.25 : 1.5, fontSize: "0.8125rem", color: "text.secondary" }}>
        {!isList && whereabouts}
        <Box sx={{ position: "relative", display: "flex", alignItems: "center", gap: 1.25, minHeight: 32 }}>
          {isList && whereabouts}
          {noteLabels.length > 0 && (
            <Box component="ul" aria-label="Labels on this note" sx={{ display: "flex", gap: 1.25, minWidth: 0, listStyle: "none", p: 0, m: 0 }}>
              {noteLabels.slice(0, labelsShown).map((label) => (
                <Box component="li" key={label.id} sx={{ display: "flex", minWidth: 0 }}><LabelChip label={label} /></Box>
              ))}
              {hidden.length > 0 && (
                <Box component="li" title={hidden.map((l) => l.name).join(", ")} sx={{ whiteSpace: "nowrap" }}>and {hidden.length} more</Box>
              )}
            </Box>
          )}
          <Box component="span" sx={{ ml: "auto", whiteSpace: "nowrap" }}>
            {showArchived && note.archived && "Archived, "}
            {isTrashed ? timeLeft(note.purge_at) : <TimeAgo value={note.updated_at} />}
          </Box>
          {/* Above the card-wide button, so these get their own clicks. */}
          <Box sx={{ position: "relative", zIndex: 1, display: "flex", flexShrink: 0, ml: -0.75, mr: -1 }}>
            {isTrashed ? (
              <>
                <Action tip="Restore" title={title} icon={<RestoreIcon />} onClick={() => actions.restore(note)} />
                <Action tip="Delete for good" title={title} icon={<DeleteForeverIcon />} hover="error.main" onClick={() => actions.deleteForever(note)} />
              </>
            ) : (
              <>
                {/* Covers the date while it shows. */}
                <Box className="card-quick" sx={{ position: "absolute", right: "100%", display: "flex", pl: 1, bgcolor: "var(--surface)" }}>
                  <Action tip="Edit" title={title} icon={<EditIcon />} onClick={() => actions.open(note)} />
                  <Action tip="Delete" title={title} icon={<DeleteIcon />} hover="error.main" onClick={() => actions.trash(note)} />
                </Box>
                <Action
                  tip="More"
                  name="More options for"
                  title={title}
                  icon={<MoreIcon />}
                  aria-haspopup="menu"
                  aria-expanded={Boolean(menuAnchor)}
                  onClick={(event) => {
                    setHasMenu(true);
                    setMenuAnchor(event.currentTarget);
                  }}
                />
              </>
            )}
          </Box>
        </Box>
      </Box>

      {hasMenu && (
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
          {item("Edit", <EditIcon />, actions.open)}
          {item(note.pinned ? "Unpin" : "Pin", <PinIcon />, actions.togglePin)}
          {item("Folder", <FolderIcon />, actions.chooseFolder)}
          {item("Labels", <LabelIcon />, actions.chooseLabels)}
          {item("Color", <PaletteIcon />, actions.chooseColor)}
          {item(note.archived ? "Move out of archive" : "Archive", note.archived ? <UnarchiveIcon /> : <ArchiveIcon />, actions.toggleArchive)}
          {item("Delete", <DeleteIcon />, actions.trash)}
        </Menu>
      )}
    </Paper>
  );
}

// Skips cards that did not change, so typing in the search box stays quick
// with hundreds of notes. This needs `labels`, `words` and `actions` to stay
// the same.
export default memo(NoteCard);
