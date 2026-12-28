import React, { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router-dom";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import BackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import FolderIcon from "@mui/icons-material/FolderOutlined";
import HistoryIcon from "@mui/icons-material/History";
import MoreIcon from "@mui/icons-material/MoreVert";
import PaletteIcon from "@mui/icons-material/PaletteOutlined";
import PinIcon from "@mui/icons-material/PushPinOutlined";
import PinnedIcon from "@mui/icons-material/PushPin";
import UnarchiveIcon from "@mui/icons-material/UnarchiveOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "../visuallyHidden";
import { useNoteDraft } from "../hooks/useNoteDraft";
import { countText, formatDate, formatSaved, wasEdited } from "../notesView";
import { placeBelow } from "../placeBelow";
import { SIZES } from "../tokens";
import ColorMenu from "./ColorMenu";
import ConfirmDialog from "./ConfirmDialog";
import FolderMenu from "./FolderMenu";
import HistoryDialog from "./HistoryDialog";
import LabelChip from "./LabelChip";
import LabelMenu from "./LabelMenu";
import LazyEditor from "./LazyEditor";

const NOTHING = { labelIds: [], folderId: null, template: undefined };

const STATUS_TEXT = {
  unsaved: "Not saved yet",
  saving: "Saving…",
  retrying: "Not saved. Trying again soon",
  failed: "Not saved",
  stopped: "Not saved",
};

function SaveProblem({ draft }) {
  const { status, problem } = draft;
  let severity = "error";
  let message = problem || status.error?.message;
  let choices = null;

  if (!problem && status.error?.latest) {
    severity = "warning";
    message = `${message} Your changes are not saved yet.`;
    choices = [
      ["Save my version", draft.keepMine],
      ["Use the other version", draft.takeOther],
    ];
  } else if (!problem && status.error?.isMissing) {
    message = "This note no longer exists. Copy any text you need before closing.";
  } else if (!problem && ["retrying", "failed"].includes(status.state)) {
    choices = [["Save now", draft.flush]];
  }
  if (!message) return null;

  return (
    <Alert severity={severity} sx={{ mt: 2, borderRadius: 1.5 }}>
      {message}
      {choices && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
          {choices.map(([label, run]) => (
            <Button key={label} color="inherit" variant="outlined" size="small" onClick={() => run()}>
              {label}
            </Button>
          ))}
        </Box>
      )}
    </Alert>
  );
}

// Where the note is and what is on it. A change of these is a move.
const placeOf = (note) => JSON.stringify([note.folder_id, note.label_ids, note.pinned, note.archived]);

// Holds the page back while there is text to save: with the browser's Back
// button, a link, or this page's own buttons. It saves first, and asks only if
// that is not possible.
function useLeaving({ needsSave, isOwnAddress, saveAll }) {
  const mayLeave = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !mayLeave.current && currentLocation.pathname !== nextLocation.pathname && !isOwnAddress(nextLocation.pathname) && needsSave()
  );
  const [isAsking, setAsking] = useState(false);
  const isBlocked = blocker.state === "blocked";
  const latest = useRef({ blocker, saveAll });
  useEffect(() => {
    latest.current = { blocker, saveAll };
  });

  useEffect(() => {
    if (!isBlocked) return;
    latest.current.saveAll().then((isSaved) => {
      if (isSaved) latest.current.blocker.proceed?.();
      else setAsking(true);
    });
  }, [isBlocked]);

  return {
    isLeaving: isBlocked && !isAsking,
    isAsking,
    stay() {
      setAsking(false);
      blocker.reset?.();
    },
    leave: () => blocker.proceed?.(),
    allow() {
      mayLeave.current = true;
    },
  };
}

// The page for one note: to read it, edit it, or start one when `noteId` is
// null. App gives it a new `key` for each note, so it always starts fresh.
function NoteEditor({ noteId, start = NOTHING, isPhone, labels, folders, onCreated, onSaved, onClose, onTrash, onRestore, onNotify }) {
  const lastPlace = useRef(null);
  const draft = useNoteDraft({
    noteId,
    start,
    onSaved(next) {
      const place = placeOf(next);
      // A note that was just made has no place yet, so it counts as moved.
      const isMoved = lastPlace.current === null ? !noteId : lastPlace.current !== place;
      lastPlace.current = place;
      onSaved(next, { isMoved });
    },
  });
  const { load, note, status } = draft;
  const [panel, setPanel] = useState({ name: null, key: 0 }); // color | labels | folder | history | more
  const [isBusy, setBusy] = useState(false);
  const uploads = useRef(new Set());
  const page = useRef(null);
  const text = useRef(null);
  const isReady = load.state === "ready";
  const isTrashed = Boolean(note?.trashed_at);
  const noteLabels = labels.labels.filter((label) => draft.labelIds.includes(label.id));
  const folder = folders.folders.find((f) => f.id === draft.folderId);
  const isBlankNew = !note && draft.isBlank;

  // Remembers where a note that is opened is, so a later change is noticed.
  useEffect(() => {
    if (note && lastPlace.current === null) lastPlace.current = placeOf(note);
  }, [note]);

  function trackUpload(work) {
    uploads.current.add(work);
    work.finally(() => uploads.current.delete(work));
  }

  async function saveAll() {
    await Promise.allSettled(uploads.current);
    return draft.flush();
  }

  const { isLeaving, isAsking, stay, leave, allow } = useLeaving({
    needsSave: () => isReady && (uploads.current.size > 0 || (draft.isDirty() && !isBlankNew)),
    isOwnAddress: (path) => path === `/note/${draft.savedId()}`,
    saveAll,
  });

  // A new note gets its own address once it exists, unless it is closing.
  const createdId = noteId ? null : note?.id;
  const created = useRef(onCreated);
  useEffect(() => {
    created.current = onCreated;
  });
  useEffect(() => {
    if (createdId && !isLeaving) created.current(createdId);
    // Once per note. `isLeaving` matters only if leaving is called off.
  }, [createdId, isLeaving]);

  const title = draft.current.title.trim();
  useEffect(() => {
    document.title = `${title || (noteId ? "Untitled" : "New note")} | Notes`;
  }, [title, noteId]);

  useEffect(() => {
    window.scrollTo?.(0, 0);
    page.current.focus({ preventScroll: true }); // So that Esc works at once.
  }, []);

  // "Done" keeps a template that was not filled in; going back leaves it.
  function finish() {
    if (start.template && draft.isUntouchedNew) draft.touch();
    onClose();
  }

  async function moveToTrash() {
    setBusy(true);
    await saveAll(); // So that restoring brings back the newest text.
    allow();
    onClose();
    onTrash(note);
  }

  function restoreFromTrash() {
    onClose();
    onRestore(note);
  }

  async function organize(change, done) {
    try {
      await draft.organize(change);
      done?.();
    } catch (err) {
      onNotify("error", err.message);
    }
  }

  function toggleArchive() {
    const { archived, pinned } = note;
    organize({ archived: !archived }, () =>
      onNotify("success", archived ? "Note moved out of the archive" : "Note archived", () =>
        organize({ archived, pinned }, () => onNotify("success", archived ? "Note archived" : "Note moved out of the archive"))
      )
    );
  }

  function handleKeyDown(event) {
    if (event.key === "Escape" && !event.defaultPrevented) return onClose();
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      finish();
    } else if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      draft.flush();
    }
  }

  const show = (name) => (event) => {
    const at = placeBelow(event.currentTarget);
    setPanel((prev) => ({ name, at, key: prev.key + 1 }));
  };
  const closePanel = () => setPanel((prev) => ({ ...prev, name: null }));
  const at = (name) => (panel.name === name ? panel.at : null);

  let saveText = STATUS_TEXT[status.state] ?? "";
  if (note && status.state === "saved") saveText = formatSaved(note.updated_at);
  if (note && draft.isBlank && status.state !== "saved") saveText = "Not saved: a note needs some text";
  if (isTrashed) saveText = "In the trash";

  // Each needs a note that exists.
  const tools = note && !isTrashed ? [
    { name: "Note color", icon: <PaletteIcon />, run: show("color"), popup: "dialog" },
    { name: "History", icon: <HistoryIcon />, run: show("history"), popup: "dialog" },
    { name: note.archived ? "Move out of archive" : "Archive", icon: note.archived ? <UnarchiveIcon /> : <ArchiveIcon />, run: toggleArchive },
    { name: "Move to trash", icon: <DeleteIcon />, run: moveToTrash },
  ] : [];
  if (isTrashed) tools.push({ name: "History", icon: <HistoryIcon />, run: show("history"), popup: "dialog" });

  const tool = ({ name, icon, run, popup, isOn }) => (
    <Tooltip key={name} title={name}>
      <span>
        <IconButton
          aria-label={name}
          aria-haspopup={popup}
          aria-pressed={isOn}
          disabled={isBusy}
          onClick={run}
          sx={{ borderRadius: 1.25, color: isOn ? "primary.main" : "text.secondary", ...(isOn && { bgcolor: "ui.accent" }) }}
        >
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  );

  const heading = (
    <Box sx={{ pt: { xs: 2.5, sm: 5 } }}>
      {!isTrashed && <Box sx={{ mt: -2, mb: 2, "&:empty": { m: 0 } }}><SaveProblem draft={draft} /></Box>}
      <InputBase
        fullWidth
        multiline
        placeholder="Title"
        value={draft.current.title}
        onChange={(event) => draft.setTitle(event.target.value.replace(/\n/g, " "))}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          text.current?.querySelector(".tiptap")?.focus();
        }}
        inputProps={{ "aria-label": "Title", readOnly: isTrashed }}
        sx={{ p: 0, fontSize: { xs: "1.625rem", sm: "2.125rem" }, fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em" }}
      />
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 1.75, mb: { xs: 2, sm: 3 } }}>
        <Button
          variant="outlined"
          size="small"
          startIcon={<FolderIcon />}
          aria-haspopup="dialog"
          aria-label={folder ? `Folder: ${folder.fullName}` : "Add to a folder"}
          disabled={isTrashed}
          onClick={show("folder")}
          sx={{ minHeight: { xs: 40, sm: 34 }, maxWidth: "100%" }}
        >
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{folder?.fullName ?? "Add to a folder"}</Box>
        </Button>
        {noteLabels.length > 0 && (
          <Box component="ul" aria-label="Labels on this note" sx={{ display: "flex", flexWrap: "wrap", gap: 1, listStyle: "none", m: 0, p: 0 }}>
            {noteLabels.map((label) => (
              <Box component="li" key={label.id} sx={{ display: "flex", px: 1.25, minHeight: { xs: 40, sm: 34 }, border: 1, borderColor: "divider", borderRadius: 1, fontSize: "0.875rem", maxWidth: "100%" }}>
                <LabelChip label={label} />
              </Box>
            ))}
          </Box>
        )}
        {!isTrashed && (
          <Button size="small" aria-haspopup="dialog" onClick={show("labels")} sx={{ minHeight: { xs: 40, sm: 34 } }}>
            {noteLabels.length > 0 ? "Edit labels" : "Add label"}
          </Button>
        )}
      </Box>
    </Box>
  );

  return (
    <Box
      ref={page}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column", bgcolor: "background.paper", outline: "none" }}
    >
      <Box
        component="header"
        sx={{
          position: "sticky", top: 0, zIndex: "appBar", display: "flex", alignItems: "center", gap: { xs: 0, sm: 0.5 },
          height: { xs: 60, sm: SIZES.header }, px: { xs: 1, sm: 2, md: `${SIZES.page}px` }, bgcolor: "background.paper", borderBottom: 1, borderColor: "divider",
        }}
      >
        <Tooltip title="Back to the list">
          <IconButton color="inherit" aria-label="Back to the list" onClick={onClose}><BackIcon /></IconButton>
        </Tooltip>
        <Typography component="h1" sx={visuallyHidden}>
          {isTrashed ? "Note in the trash" : noteId || note ? "Edit note" : "New note"}
        </Typography>
        {isReady && (
          <Typography
            noWrap
            variant="body2"
            data-testid="save-status"
            sx={{ flex: 1, ml: 1, fontWeight: 500, color: note && status.state === "saved" && !isTrashed ? "success.main" : "text.secondary" }}
          >
            {saveText}
          </Typography>
        )}
        {isReady && note && !isTrashed && tool({
          name: note.pinned ? "Unpin" : "Pin", icon: note.pinned ? <PinnedIcon /> : <PinIcon />, isOn: note.pinned, run: () => organize({ pinned: !note.pinned }),
        })}
        {isReady && !isPhone && tools.map(tool)}
        {isReady && isPhone && tools.length > 0 && tool({ name: "More", icon: <MoreIcon />, popup: "menu", run: show("more") })}
        {isReady && isTrashed && <Button variant="contained" onClick={restoreFromTrash} sx={{ ml: 1 }}>Restore</Button>}
        {isReady && !isTrashed && !isPhone && (
          <Button variant="contained" onClick={finish} disabled={isBusy || isLeaving} sx={{ ml: 1 }}>{isLeaving ? "Saving…" : "Done"}</Button>
        )}
      </Box>

      <Box component="main" ref={text} sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {load.state === "loading" && (
          <Box role="status" aria-label="Opening the note" sx={{ display: "grid", placeItems: "center", minHeight: 280 }}>
            <CircularProgress />
          </Box>
        )}
        {load.state === "error" && (
          <Alert
            severity="error"
            action={<Button color="inherit" size="small" onClick={draft.reopen}>Try again</Button>}
            sx={{ m: 3, borderRadius: 1.5 }}
          >
            {load.error}
          </Alert>
        )}
        {isReady && (
          <LazyEditor
            key={draft.initial.key}
            isPage
            isPhone={isPhone}
            heading={heading}
            initialBody={draft.initial.body}
            isReadOnly={isTrashed}
            autoFocus={!noteId && !start.template}
            onChange={draft.setBody}
            onBusy={trackUpload}
          />
        )}
      </Box>

      {isReady && (
        <Box
          component="footer"
          sx={{
            display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 3, px: { xs: 2.5, md: `${SIZES.page}px` }, py: 1.5,
            // Room for the tools at the bottom of a phone.
            mb: isPhone && !isTrashed ? 7 : 0, borderTop: 1, borderColor: "divider", fontSize: "0.8125rem", color: "text.secondary",
          }}
        >
          <span>
            {note && `Created ${formatDate(note.created_at)}`}
            {note && wasEdited(note) && `, last edited ${formatDate(note.updated_at)}`}
          </span>
          <span>{countText(draft.current)}</span>
        </Box>
      )}

      {panel.name === "history" && (
        <HistoryDialog noteId={note.id} isReadOnly={isTrashed} onClose={closePanel} onRestore={draft.restore} />
      )}
      <Menu open={panel.name === "more"} onClose={closePanel} anchorReference="anchorPosition" anchorPosition={panel.at}>
        {tools.map(({ name, icon, run }) => (
          <MenuItem
            key={name}
            onClick={(event) => {
              closePanel();
              run(event);
            }}
          >
            <ListItemIcon>{icon}</ListItemIcon>
            {name}
          </MenuItem>
        ))}
      </Menu>
      <ColorMenu key={`color-${panel.key}`} at={at("color")} color={note?.color} onClose={closePanel} onChange={(color) => draft.organize({ color })} />
      <LabelMenu
        key={`labels-${panel.key}`}
        at={at("labels")}
        labelIds={draft.labelIds}
        labels={labels.labels}
        onClose={closePanel}
        onCreateLabel={labels.create}
        onChange={(labelIds) => draft.organize({ labelIds })}
      />
      <FolderMenu
        key={`folder-${panel.key}`}
        at={at("folder")}
        folderId={draft.folderId}
        folders={folders.folders}
        onClose={closePanel}
        onCreateFolder={folders.create}
        onChange={(folderId) => draft.organize({ folderId })}
      />
      <ConfirmDialog
        open={isAsking}
        title="Close without saving?"
        text="Your last changes to this note have not been saved."
        cancelLabel="Keep editing"
        confirmLabel="Close without saving"
        onCancel={stay}
        onConfirm={leave}
      />
    </Box>
  );
}

export default NoteEditor;
