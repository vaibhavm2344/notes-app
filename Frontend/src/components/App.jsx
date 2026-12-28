import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Snackbar from "@mui/material/Snackbar";
import Typography from "@mui/material/Typography";
import { createNote, getNotes, removeNote, updateNote } from "../api";
import { selectNotes, SORTS } from "../notesView";
import { usePreference } from "../preferences";
import CreateArea from "./CreateArea";
import DeleteDialog from "./DeleteDialog";
import Header from "./Header";
import Note from "./Note";
import NoteDialog from "./NoteDialog";
import NotesToolbar from "./NotesToolbar";

const layout = (view) => ({
  display: "grid",
  gap: 2,
  gridTemplateColumns: view === "list" ? "1fr" : "repeat(auto-fill, minmax(min(100%, 270px), 1fr))",
});

function Message({ title, heading = "p", children }) {
  return (
    <Box sx={{ textAlign: "center", py: 8 }}>
      <Typography variant="h2" component={heading}>{title}</Typography>
      <Typography color="text.secondary" component="div" sx={{ mt: 0.5 }}>{children}</Typography>
    </Box>
  );
}

function App() {
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [notes, setNotes] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = usePreference("notes.sort", Object.keys(SORTS), "newest");
  const [view, setView] = usePreference("notes.view", ["grid", "list"], "grid");
  // Dialogs keep their note while closing, so `open` is stored separately.
  const [editing, setEditing] = useState({ note: null, open: false, key: 0 });
  const [deleting, setDeleting] = useState({ note: null, open: false, busy: false });
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      setNotes([]);
      navigate("/login");
    }
  }, [isLoaded, isSignedIn, navigate]);

  const loadNotes = useCallback(async () => {
    setStatus("loading");
    try {
      setNotes(await getNotes());
      setStatus("ready");
    } catch (err) {
      setLoadError(err.message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (isLoaded && isSignedIn && userId) loadNotes();
  }, [isLoaded, isSignedIn, userId, loadNotes]);

  const isSearching = query.trim() !== "";
  const visible = useMemo(() => selectNotes(notes, query, sort), [notes, query, sort]);

  const showToast = (severity, message) => setToast({ open: true, severity, message });
  const closeToast = () => setToast((prev) => ({ ...prev, open: false }));

  // Errors are left to CreateArea, which keeps the text and shows the message.
  async function addNote(newNote) {
    const saved = await createNote(newNote);
    setNotes((prev) => [saved, ...prev]);
    setQuery(""); // Otherwise a search could hide the note just saved.
    showToast("success", "Note saved");
  }

  const replaceNote = (note) => setNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)));

  // Errors are left to NoteDialog, like addNote above.
  async function saveNote(changes) {
    try {
      replaceNote(await updateNote(changes));
    } catch (err) {
      if (err.latest) replaceNote(err.latest); // Keep the card behind up to date.
      throw err;
    }
    closeEditor();
    showToast("success", "Changes saved");
  }

  const closeEditor = () => setEditing((prev) => ({ ...prev, open: false }));

  async function confirmDelete() {
    const { id } = deleting.note;
    setDeleting((prev) => ({ ...prev, busy: true }));
    try {
      await removeNote(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      closeEditor();
      showToast("success", "Note deleted");
    } catch (err) {
      showToast("error", err.message);
    }
    setDeleting((prev) => ({ ...prev, open: false, busy: false }));
  }

  if (!isLoaded) {
    return (
      <Box role="status" aria-label="Loading" sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      <Header query={query} onQueryChange={setQuery} />
      <Container component="main" maxWidth="lg" sx={{ pt: 3, pb: 10 }}>
        {status === "loading" && (
          <Box role="status" aria-label="Loading notes">
            <Skeleton variant="rounded" height={64} sx={{ mb: 5 }} />
            <Box sx={layout(view)}>
              {[0, 1, 2, 3].map((n) => (
                <Skeleton key={n} variant="rounded" height={view === "list" ? 110 : 190} />
              ))}
            </Box>
          </Box>
        )}

        {status === "error" && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={loadNotes}>
                Try again
              </Button>
            }
          >
            {loadError}
          </Alert>
        )}

        {/* Hidden until notes load, so a slow list cannot overwrite a new note. */}
        {status === "ready" && (
          <>
            <CreateArea onAdd={addNote} />
            {notes.length > 0 && (
              <NotesToolbar
                shown={visible.length}
                total={notes.length}
                isSearching={isSearching}
                sort={sort}
                onSortChange={setSort}
                view={view}
                onViewChange={setView}
              />
            )}
            {visible.length > 0 && (
              <Box component="ul" aria-label="Notes" sx={{ ...layout(view), listStyle: "none", m: 0, p: 0 }}>
                {visible.map((note) => (
                  <Note
                    key={note.id}
                    note={note}
                    isList={view === "list"}
                    onOpen={(n) => setEditing((prev) => ({ note: n, open: true, key: prev.key + 1 }))}
                    onDelete={(n) => setDeleting({ note: n, open: true, busy: false })}
                  />
                ))}
              </Box>
            )}
            {notes.length === 0 && (
              <Message title="No notes yet" heading="h1">Write your first one in the box above.</Message>
            )}
            {notes.length > 0 && visible.length === 0 && (
              <Message title={`Nothing matches “${query.trim()}”`}>
                Check the spelling or try fewer words.
                <Box sx={{ mt: 2 }}>
                  <Button variant="outlined" onClick={() => setQuery("")}>
                    Show all notes
                  </Button>
                </Box>
              </Message>
            )}
          </>
        )}
      </Container>

      <NoteDialog
        key={editing.key} // A fresh draft each time a note is opened.
        note={editing.note}
        open={editing.open}
        onClose={closeEditor}
        onSave={saveNote}
        onDelete={(note) => setDeleting({ note, open: true, busy: false })}
      />
      <DeleteDialog
        note={deleting.note}
        open={deleting.open}
        isDeleting={deleting.busy}
        onCancel={() => setDeleting((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmDelete}
      />
      <Snackbar
        open={toast.open}
        autoHideDuration={toast.severity === "error" ? 8000 : 3500}
        onClose={(event, reason) => reason !== "clickaway" && closeToast()}
      >
        <Alert severity={toast.severity} variant="filled" onClose={closeToast}>
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  );
}

export default App;
