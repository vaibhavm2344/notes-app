import React, { useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputBase from "@mui/material/InputBase";
import Paper from "@mui/material/Paper";
import { lengthProblem } from "../notesView";

const EMPTY_NOTE = { title: "", content: "" };

function CreateArea({ onAdd, isHidden = false }) {
  const [isExpanded, setExpanded] = useState(false);
  const [note, setNote] = useState(EMPTY_NOTE);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // State updates too late to stop a second click in the same moment.
  const saving = useRef(false);
  const contentRef = useRef(null);

  const isEmpty = !note.title.trim() && !note.content.trim();
  const tooLong = lengthProblem(note);

  function handleChange(event) {
    const { name, value } = event.target;
    setNote((prev) => ({ ...prev, [name]: value }));
  }

  async function submitNote(event) {
    event.preventDefault();
    if (isEmpty || tooLong || saving.current) return;

    saving.current = true;
    setSaving(true);
    setError("");
    try {
      await onAdd(note);
      setNote(EMPTY_NOTE); // Only clear once the server has the note.
      contentRef.current?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      saving.current = false;
      setSaving(false);
    }
  }

  function handleContentKeyDown(event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) submitNote(event);
  }

  return (
    <Paper
      component="form"
      variant="outlined"
      aria-label="New note"
      onSubmit={submitNote}
      sx={{
        // Hidden rather than removed, so a half-written note survives a visit
        // to the archive or trash.
        display: isHidden ? "none" : "block",
        borderTop: "10px solid", borderTopColor: "pad.main", px: 2, py: 1.25,
        "&:focus-within": { borderColor: "primary.main", borderTopColor: "pad.main" },
      }}
    >
      {isExpanded && (
        <InputBase
          fullWidth
          name="title"
          placeholder="Title"
          value={note.title}
          onChange={handleChange}
          readOnly={isSaving}
          inputProps={{ "aria-label": "Title" }}
          sx={{ fontSize: "1.1875rem", fontWeight: 700 }}
        />
      )}
      <InputBase
        fullWidth
        multiline
        minRows={isExpanded ? 3 : 1}
        maxRows={14}
        name="content"
        placeholder="Write a note"
        value={note.content}
        onChange={handleChange}
        onFocus={() => setExpanded(true)}
        onKeyDown={handleContentKeyDown}
        readOnly={isSaving}
        inputRef={contentRef}
        inputProps={{ "aria-label": "Note" }}
      />
      {(tooLong || error) && <Alert severity="error" sx={{ mt: 1 }}>{tooLong || error}</Alert>}
      {isExpanded && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1 }}>
          {/* Offered only when there is no text to lose. */}
          {isEmpty && (
            <Button color="inherit" onClick={() => setExpanded(false)}>
              Close
            </Button>
          )}
          <Button type="submit" variant="contained" disabled={isSaving || isEmpty || Boolean(tooLong)}>
            {isSaving ? "Saving…" : "Save note"}
          </Button>
        </Box>
      )}
    </Paper>
  );
}

export default CreateArea;
