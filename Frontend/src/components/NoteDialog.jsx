import React, { useRef, useState } from "react";
import FolderIcon from "@mui/icons-material/FolderOutlined";
import HistoryIcon from "@mui/icons-material/History";
import LabelIcon from "@mui/icons-material/LabelOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useNoteDraft } from "../hooks/useNoteDraft";
import { countText, formatDate, wasEdited } from "../notesView";
import ConfirmDialog from "./ConfirmDialog";
import HistoryDialog from "./HistoryDialog";
import LabelTags from "./LabelTags";
import LazyEditor from "./LazyEditor";
import NoteFolderDialog from "./NoteFolderDialog";
import NoteLabelsDialog from "./NoteLabelsDialog";

const STATUS_TEXT = {
  saved: "Saved",
  unsaved: "Not saved yet",
  saving: "Saving…",
  retrying: "Not saved. Trying again soon",
  failed: "Not saved",
  stopped: "Not saved",
};

const Loading = () => (
  <Box role="status" aria-label="Opening the note" sx={{ display: "grid", placeItems: "center", minHeight: 280 }}>
    <CircularProgress />
  </Box>
);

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
    <Alert severity={severity} sx={{ mx: 3, mb: 1, flexShrink: 0 }}>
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

// Opens a note to read or edit, or starts a new one when `noteId` is null.
// The parent gives it a new `key` each time, so it always starts fresh.
function NoteDialog({
  noteId, start, labels, folders, isTrashed = false, open, onClose, onSaved, onTrash, onRestore, onCreateLabel, onCreateFolder,
}) {
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const draft = useNoteDraft({ noteId, start, isReadOnly: isTrashed, onSaved });
  const { load, note, status } = draft;
  const [isClosing, setClosing] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const [panel, setPanel] = useState(null); // labels | folder | history
  const uploads = useRef(new Set());
  const isReady = load.state === "ready";
  const noteLabels = labels.filter((label) => draft.labelIds.includes(label.id));
  const isBlankNew = !note && draft.isBlank;
  const folder = folders.find((f) => f.id === draft.folderId);

  function trackUpload(work) {
    uploads.current.add(work);
    work.finally(() => uploads.current.delete(work));
  }

  async function saveAll() {
    await Promise.allSettled(uploads.current);
    return draft.flush();
  }

  // Saves what is left first, and asks only if that is not possible.
  async function requestClose() {
    if (isClosing) return;
    if (!isReady || (!note && uploads.current.size === 0 && (isBlankNew || !draft.isDirty()))) return onClose();
    setClosing(true);
    const isSaved = await saveAll();
    setClosing(false);
    if (isSaved) onClose();
    else setAsking(true);
  }

  // "Done" keeps a template that was not filled in; Escape leaves it.
  function finish() {
    if (start.template && draft.isUntouchedNew) draft.touch();
    return requestClose();
  }

  async function moveToTrash() {
    setClosing(true);
    await saveAll(); // So that restoring brings back the newest text.
    setClosing(false);
    onTrash(note);
  }

  function handleKeyDown(event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      requestClose();
    } else if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      draft.flush();
    }
  }

  let heading = noteId ? "Edit note" : "New note";
  if (isTrashed) heading = "Note in the trash";

  let saveText = STATUS_TEXT[status.state];
  if (!note && status.state === "saved") saveText = "";
  if (note && draft.isBlank && status.state !== "saved") saveText = "Not saved: a note needs some text";

  return (
    <>
      <Dialog
        open={open}
        onClose={requestClose}
        onKeyDownCapture={handleKeyDown}
        fullWidth
        maxWidth="md"
        fullScreen={isPhone}
        aria-labelledby="edit-title"
        slotProps={{ paper: { sx: { borderTop: "10px solid", borderTopColor: "pad.main" } } }}
      >
        <DialogTitle
          id="edit-title"
          component="div"
          sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 2 }}
        >
          <Typography component="h2" sx={{ fontSize: "1.375rem", fontWeight: 700 }}>{heading}</Typography>
          {!isTrashed && isReady && (
            <Typography component="span" variant="body2" color="text.secondary" data-testid="save-status">
              {saveText}
            </Typography>
          )}
        </DialogTitle>
        <DialogContent>
          {load.state === "loading" && <Loading />}
          {load.state === "error" && (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={draft.reopen}>Try again</Button>}
            >
              {load.error}
            </Alert>
          )}
          {isReady && (
            <>
              <TextField
                fullWidth
                margin="dense"
                label="Title"
                value={draft.current.title}
                onChange={(event) => draft.setTitle(event.target.value)}
                sx={{ mb: 2 }}
                slotProps={{ htmlInput: { readOnly: isTrashed }, input: { sx: { fontWeight: 700 } } }}
              />
              <LazyEditor
                key={draft.initial.key}
                initialBody={draft.initial.body}
                isReadOnly={isTrashed}
                autoFocus={!noteId && !start.template}
                onChange={draft.setBody}
                onBusy={trackUpload}
              />
              <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 1 }}>
                {!isTrashed && (
                  <>
                    <Button variant="outlined" size="small" startIcon={<FolderIcon />} aria-haspopup="dialog" onClick={() => setPanel("folder")}>
                      {folder ? `Folder: ${folder.fullName}` : "Folder"}
                    </Button>
                    <Button variant="outlined" size="small" startIcon={<LabelIcon />} aria-haspopup="dialog" onClick={() => setPanel("labels")}>
                      Labels
                    </Button>
                  </>
                )}
                {note && (
                  <Button variant="outlined" size="small" startIcon={<HistoryIcon />} aria-haspopup="dialog" onClick={() => setPanel("history")}>
                    History
                  </Button>
                )}
                {noteLabels.length > 0 && <LabelTags labels={noteLabels} />}
              </Box>
              <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 2, mt: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  {note && `Created ${formatDate(note.created_at)}`}
                  {note && wasEdited(note) && `, last edited ${formatDate(note.updated_at)}`}
                </Typography>
                <Typography variant="body2" color="text.secondary">{countText(draft.current)}</Typography>
              </Box>
            </>
          )}
        </DialogContent>
        {isReady && !isTrashed && <SaveProblem draft={draft} />}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {note && isTrashed && (
            <Button color="inherit" sx={{ mr: "auto" }} onClick={() => onRestore(note)}>Restore</Button>
          )}
          {note && !isTrashed && (
            <Button color="error" sx={{ mr: "auto" }} onClick={moveToTrash} disabled={isClosing}>Delete</Button>
          )}
          <Button variant="contained" onClick={finish} disabled={isClosing}>
            {isClosing ? "Saving…" : "Done"}
          </Button>
        </DialogActions>
      </Dialog>
      {panel === "history" && open && (
        <HistoryDialog noteId={note.id} isReadOnly={isTrashed} onClose={() => setPanel(null)} onRestore={draft.restore} />
      )}
      {panel === "folder" && (
        <NoteFolderDialog
          open={open}
          folderId={draft.folderId}
          folders={folders}
          onClose={() => setPanel(null)}
          onCreateFolder={onCreateFolder}
          onSave={(folderId) => draft.organize({ folderId })}
        />
      )}
      {panel === "labels" && (
        <NoteLabelsDialog
          open={open}
          labelIds={draft.labelIds}
          labels={labels}
          onClose={() => setPanel(null)}
          onCreateLabel={onCreateLabel}
          onSave={(labelIds) => draft.organize({ labelIds })}
        />
      )}
      <ConfirmDialog
        open={open && isAsking}
        title="Close without saving?"
        text="Your last changes to this note have not been saved."
        cancelLabel="Keep editing"
        confirmLabel="Close without saving"
        onCancel={() => setAsking(false)}
        onConfirm={onClose}
      />
    </>
  );
}

export default NoteDialog;
