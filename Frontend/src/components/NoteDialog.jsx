import React, { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { formatDate, lengthProblem, wasEdited } from "../notesView";
import ConfirmDialog from "./ConfirmDialog";

// Opens a note to read or edit. The parent gives it a new `key` for each note,
// so the draft always starts from the saved text.
function NoteDialog({ note, open, onClose, onSave, onDelete, onRestore }) {
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  // The saved version this draft is based on. Changes after a conflict.
  const [base, setBase] = useState(note);
  const [draft, setDraft] = useState({ title: note?.title ?? "", content: note?.content ?? "" });
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  // What to do once the person agrees to lose their changes.
  const [afterDiscard, setAfterDiscard] = useState(null);
  const saving = useRef(false);

  const isDirty = Boolean(base) && (draft.title !== base.title || draft.content !== base.content);
  const isTrashed = Boolean(note?.trashed_at);
  const isEmpty = !draft.title.trim() && !draft.content.trim();
  const tooLong = lengthProblem(draft);
  const latest = error?.latest;

  // Lets the browser warn before the tab closes with unsaved changes.
  useEffect(() => {
    if (!open || !isDirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [open, isDirty]);

  if (!note) return null;

  function handleChange(event) {
    const { name, value } = event.target;
    setDraft((prev) => ({ ...prev, [name]: value }));
  }

  async function save(revision) {
    if (saving.current || isEmpty || tooLong) return;
    saving.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave({ id: note.id, ...draft, revision });
    } catch (err) {
      setError(err);
    } finally {
      saving.current = false;
      setSaving(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (isDirty && !latest) save(base.revision);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) handleSubmit(event);
  }

  // Runs an action that would lose unsaved changes, asking first if needed.
  function leave(action) {
    if (isSaving) return;
    if (isDirty) setAfterDiscard(() => action);
    else action();
  }

  const requestClose = () => leave(onClose);

  function loadLatest() {
    setBase(latest);
    setDraft({ title: latest.title, content: latest.content });
    setError(null);
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={requestClose}
        fullWidth
        maxWidth="md"
        fullScreen={isPhone}
        aria-labelledby="edit-title"
        slotProps={{ paper: { sx: { borderTop: "10px solid", borderTopColor: "pad.main" } } }}
      >
        {/* Fills the dialog, so long notes scroll while the buttons stay put. */}
        <Box
          component="form"
          noValidate
          onSubmit={handleSubmit}
          sx={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0 }}
        >
          <DialogTitle id="edit-title" sx={{ fontSize: "1.375rem", fontWeight: 700 }}>
            {isTrashed ? "Note in the trash" : "Edit note"}
          </DialogTitle>
          <DialogContent>
            <TextField
              fullWidth
              margin="dense"
              name="title"
              label="Title"
              value={draft.title}
              onChange={handleChange}
              slotProps={{ htmlInput: { readOnly: isSaving || isTrashed }, input: { sx: { fontWeight: 700 } } }}
            />
            <TextField
              fullWidth
              multiline
              minRows={8}
              margin="normal"
              name="content"
              label="Note"
              value={draft.content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              slotProps={{ htmlInput: { readOnly: isSaving || isTrashed } }}
            />
            <Typography variant="body2" color="text.secondary">
              Created {formatDate(base.created_at)}
              {wasEdited(base) && `, last edited ${formatDate(base.updated_at)}`}
            </Typography>
          </DialogContent>
          {tooLong && (
            <Alert severity="error" sx={{ mx: 3, mb: 1, flexShrink: 0 }}>
              {tooLong}
            </Alert>
          )}
          {error && (
            <Alert severity={latest ? "warning" : "error"} sx={{ mx: 3, mb: 1, flexShrink: 0 }}>
              {error.message}
              {latest && (
                <>
                  {" Your changes are not saved yet."}
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
                    <Button color="inherit" variant="outlined" size="small" onClick={() => save(latest.revision)}>
                      Save my version
                    </Button>
                    <Button color="inherit" variant="outlined" size="small" onClick={loadLatest}>
                      Use the other version
                    </Button>
                  </Box>
                </>
              )}
            </Alert>
          )}
          <DialogActions sx={{ px: 3, pb: 2 }}>
            {isTrashed ? (
              <Button color="inherit" sx={{ mr: "auto" }} onClick={() => onRestore(note)}>
                Restore
              </Button>
            ) : (
              <Button color="error" sx={{ mr: "auto" }} onClick={() => leave(() => onDelete(note))} disabled={isSaving}>
                Delete
              </Button>
            )}
            <Button color="inherit" onClick={requestClose} disabled={isSaving}>
              {isDirty ? "Cancel" : "Close"}
            </Button>
            {!isTrashed && (
              <Button
                type="submit"
                variant="contained"
                disabled={!isDirty || isEmpty || Boolean(tooLong) || isSaving || Boolean(latest)}
              >
                {isSaving ? "Saving…" : "Save changes"}
              </Button>
            )}
          </DialogActions>
        </Box>
      </Dialog>
      <ConfirmDialog
        open={open && afterDiscard !== null}
        title="Discard your changes?"
        text="The changes you made to this note have not been saved."
        cancelLabel="Keep editing"
        confirmLabel="Discard changes"
        onCancel={() => setAfterDiscard(null)}
        onConfirm={() => afterDiscard()}
      />
    </>
  );
}

export default NoteDialog;
