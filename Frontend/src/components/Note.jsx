import React, { memo, useState } from "react";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import DeleteForeverIcon from "@mui/icons-material/DeleteForeverOutlined";
import FolderIcon from "@mui/icons-material/FolderOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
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
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { fileUrl } from "../api";
import { surface } from "../colors";
import { formatDate, timeLeft, wasEdited } from "../notesView";
import LabelTags from "./LabelTags";
import NotePreview from "./NotePreview";

const LABELS_SHOWN = 3;

const clamp = (lines) => ({
  display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: String(lines), overflow: "hidden",
});

// `name` is read out with the note's title, so the buttons can be told apart.
function Action({ tip, name = tip, title, icon, hover = "primary.main", ...props }) {
  return (
    <Tooltip title={tip}>
      <IconButton
        aria-label={title ? `${name} note: ${title}` : `${name} untitled note`}
        sx={{ color: "text.secondary", "&:hover": { color: hover } }}
        {...props}
      >
        {icon}
      </IconButton>
    </Tooltip>
  );
}

function Note({ note, labels, folderName = "", headingLevel = "h2", isList, showArchived = false, actions }) {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [hasMenu, setHasMenu] = useState(false); // Made on first use.
  const title = note.title.trim();
  const isTrashed = Boolean(note.trashed_at);
  const noteLabels = labels.filter((label) => note.label_ids.includes(label.id));

  const choose = (action) => () => {
    setMenuAnchor(null);
    action(note);
  };

  let date = wasEdited(note) ? `Edited ${formatDate(note.updated_at)}` : formatDate(note.created_at);
  if (isTrashed) date = timeLeft(note.purge_at);
  if (showArchived && note.archived) date = `Archived. ${date}`;

  return (
    <Paper
      component="li"
      variant="outlined"
      sx={[
        {
          position: "relative", display: "flex", flexDirection: "column", p: 2, pb: 1,
          "&:hover, &:focus-within": { borderColor: "primary.main" },
        },
        surface(note.color),
      ]}
    >
      {note.cover_id && (
        <Box
          component="img"
          src={fileUrl(note.cover_id)}
          alt="Photo in this note"
          loading="lazy"
          sx={{ display: "block", width: "calc(100% + 32px)", height: 160, mx: -2, mt: -2, mb: 1.5, objectFit: "cover", borderRadius: "5px 5px 0 0" }}
        />
      )}
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <Typography variant="h2" component={headingLevel} sx={{ flex: 1, minWidth: 0 }}>
          {/* The button's ::after covers the card, so all of it opens the note. */}
          <ButtonBase
            onClick={() => actions.open(note)}
            aria-haspopup="dialog"
            sx={{
              font: "inherit", textAlign: "left", color: title ? "text.primary" : "text.secondary",
              "&::after": { content: '""', position: "absolute", inset: 0 },
            }}
          >
            <Box component="span" sx={{ ...clamp(2), overflowWrap: "anywhere" }}>
              {title || "Untitled"}
            </Box>
          </ButtonBase>
        </Typography>
        {!isTrashed && (
          <Box sx={{ position: "relative", zIndex: 1, mt: -1, mr: -1 }}>
            <Action
              tip={note.pinned ? "Unpin" : "Pin"}
              title={title}
              icon={note.pinned ? <PinnedIcon /> : <PinIcon />}
              onClick={() => actions.togglePin(note)}
            />
          </Box>
        )}
      </Box>

      {note.preview_body && <NotePreview body={note.preview_body} isShort={isList} />}
      {!note.body && !note.preview_body && !note.cover_id && note.preview.trim() && (
        <Typography sx={{ mt: 0.75, whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...clamp(isList ? 2 : 7) }}>
          {note.preview}
        </Typography>
      )}
      {folderName && (
        <Typography variant="body2" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 1.25 }}>
          <FolderIcon titleAccess="Folder:" fontSize="small" />
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{folderName}</Box>
        </Typography>
      )}
      {noteLabels.length > 0 && (
        <Box sx={{ mt: 1.25 }}>
          <LabelTags labels={noteLabels} max={LABELS_SHOWN} />
        </Box>
      )}

      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mt: "auto", pt: 1 }}>
        <Typography variant="body2" color="text.secondary">{date}</Typography>
        {/* Above the card-wide button, so these get their own clicks. */}
        <Box sx={{ position: "relative", zIndex: 1, display: "flex", mr: -1 }}>
          {isTrashed ? (
            <>
              <Action tip="Restore" title={title} icon={<RestoreIcon />} onClick={() => actions.restore(note)} />
              <Action
                tip="Delete for good"
                title={title}
                icon={<DeleteForeverIcon />}
                hover="error.main"
                onClick={() => actions.deleteForever(note)}
              />
            </>
          ) : (
            <>
              <Action tip="Edit" title={title} icon={<EditIcon />} aria-haspopup="dialog" onClick={() => actions.open(note)} />
              <Action tip="Delete" title={title} icon={<DeleteIcon />} hover="error.main" onClick={() => actions.trash(note)} />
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

      {hasMenu && (
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
          <MenuItem onClick={choose(actions.toggleArchive)}>
            <ListItemIcon>{note.archived ? <UnarchiveIcon /> : <ArchiveIcon />}</ListItemIcon>
            {note.archived ? "Move out of archive" : "Archive"}
          </MenuItem>
          <MenuItem onClick={choose(actions.chooseFolder)}>
            <ListItemIcon><FolderIcon /></ListItemIcon>
            Folder
          </MenuItem>
          <MenuItem onClick={choose(actions.chooseLabels)}>
            <ListItemIcon><LabelIcon /></ListItemIcon>
            Labels
          </MenuItem>
          <MenuItem onClick={choose(actions.chooseColor)}>
            <ListItemIcon><PaletteIcon /></ListItemIcon>
            Color
          </MenuItem>
        </Menu>
      )}
    </Paper>
  );
}

// Skips cards that did not change, so typing in the search box stays quick
// with hundreds of notes. This needs `labels` and `actions` to stay the same.
export default memo(Note);
