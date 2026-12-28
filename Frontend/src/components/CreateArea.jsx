import React, { useRef, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Fab from "@mui/material/Fab";
import Zoom from "@mui/material/Zoom";

const EMPTY_NOTE = { title: "", content: "" };

function CreateArea({ onAdd }) {
  const [isExpanded, setExpanded] = useState(false);
  const [note, setNote] = useState(EMPTY_NOTE);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // State updates too late to stop a second click in the same moment.
  const saving = useRef(false);

  const isEmpty = !note.title.trim() && !note.content.trim();

  function handleChange(event) {
    const { name, value } = event.target;
    setNote((prev) => ({ ...prev, [name]: value }));
  }

  async function submitNote(event) {
    event.preventDefault();
    if (isEmpty || saving.current) return;

    saving.current = true;
    setSaving(true);
    setError("");
    try {
      await onAdd(note);
      setNote(EMPTY_NOTE); // Only clear once the server has the note.
    } catch (err) {
      setError(err.message);
    } finally {
      saving.current = false;
      setSaving(false);
    }
  }

  return (
    <div>
      <form className="create-note" onSubmit={submitNote}>
        {isExpanded ? (
          <input
            autoFocus
            name="title"
            placeholder="Title"
            aria-label="Title"
            onChange={handleChange}
            value={note.title}
            readOnly={isSaving}
          />
        ) : null}
        <textarea
          onClick={() => setExpanded(true)}
          name="content"
          placeholder="Take a note..."
          aria-label="Note"
          rows={isExpanded ? 3 : 1}
          onChange={handleChange}
          value={note.content}
          readOnly={isSaving}
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Zoom in={isExpanded}>
          <Fab type="submit" aria-label="Add note" disabled={isSaving || isEmpty}>
            <AddIcon />
          </Fab>
        </Zoom>
      </form>
    </div>
  );
}

export default CreateArea;
