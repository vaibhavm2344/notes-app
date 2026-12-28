import React, { useEffect, useMemo, useState } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Snackbar from "@mui/material/Snackbar";
import Typography from "@mui/material/Typography";
import * as api from "../api";
import { useLabels } from "../hooks/useLabels";
import { useNotes } from "../hooks/useNotes";
import { selectNotes, SORTS } from "../notesView";
import { usePreference } from "../preferences";
import ColorDialog from "./ColorDialog";
import ConfirmDialog from "./ConfirmDialog";
import CreateArea from "./CreateArea";
import Header from "./Header";
import ManageLabelsDialog from "./ManageLabelsDialog";
import Note from "./Note";
import NoteDialog from "./NoteDialog";
import NoteLabelsDialog from "./NoteLabelsDialog";
import NotesToolbar from "./NotesToolbar";
import Sidebar from "./Sidebar";

const layoutStyle = (layout) => ({
  display: "grid",
  gap: 2,
  gridTemplateColumns: layout === "list" ? "1fr" : "repeat(auto-fill, minmax(min(100%, 270px), 1fr))",
});

const VIEWS = {
  active: { title: "Your notes", empty: "No notes yet", hint: "Write your first one in the box above." },
  archive: {
    title: "Archive",
    empty: "The archive is empty",
    hint: "Archive a note to keep it without seeing it every day.",
  },
  trash: { title: "Trash", empty: "The trash is empty", hint: "Deleted notes wait here before they are gone for good." },
};

function Message({ title, heading = "p", children }) {
  return (
    <Box sx={{ textAlign: "center", py: 8 }}>
      <Typography variant="h2" component={heading} sx={{ overflowWrap: "anywhere" }}>{title}</Typography>
      <Typography color="text.secondary" component="div" sx={{ mt: 0.5 }}>{children}</Typography>
    </Box>
  );
}

// Which list the address points to. A label shows part of the active notes.
function useView() {
  const isArchive = useMatch("/archive");
  const isTrash = useMatch("/trash");
  const labelId = useMatch("/label/:labelId")?.params.labelId ?? null;
  return { view: isTrash ? "trash" : isArchive ? "archive" : "active", labelId };
}

// Dialogs keep their note while closing, and get a new key each time they open
// so they always start fresh.
function useDialog() {
  const [state, setState] = useState({ note: null, open: false, key: 0 });
  return {
    ...state,
    show: (note) => setState((prev) => ({ note, open: true, key: prev.key + 1 })),
    close: () => setState((prev) => ({ ...prev, open: false })),
  };
}

function App() {
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const currentUser = isLoaded && isSignedIn ? userId : null;
  const { view, labelId } = useView();
  const notes = useNotes(view, currentUser);
  const labels = useLabels(currentUser);

  const [query, setQuery] = useState("");
  const [sort, setSort] = usePreference("notes.sort", Object.keys(SORTS), "newest");
  const [layout, setLayout] = usePreference("notes.view", ["grid", "list"], "grid");
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isManagingLabels, setManagingLabels] = useState(false);
  const editor = useDialog();
  const colorDialog = useDialog();
  const labelsDialog = useDialog();
  const deleteDialog = useDialog();
  const emptyDialog = useDialog();
  const [isDeleting, setDeleting] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: "success", message: "", undo: null });

  useEffect(() => {
    if (isLoaded && !isSignedIn) navigate("/login");
  }, [isLoaded, isSignedIn, navigate]);

  // Each view starts at the top with its whole list.
  useEffect(() => {
    setQuery("");
    window.scrollTo?.(0, 0);
  }, [view, labelId]);

  const label = labels.labels.find((l) => l.id === labelId);
  const isUnknownLabel = labelId !== null && labels.status === "ready" && !label;
  const inView = useMemo(
    () => (labelId ? notes.notes.filter((n) => n.label_ids.includes(labelId)) : notes.notes),
    [notes.notes, labelId]
  );
  const isSearching = query.trim() !== "";
  const visible = useMemo(() => selectNotes(inView, query, sort), [inView, query, sort]);
  const pinned = view === "active" ? visible.filter((n) => n.pinned) : [];
  const others = pinned.length > 0 ? visible.filter((n) => !n.pinned) : visible;
  const title = labelId ? (label?.name ?? "Label") : VIEWS[view].title;

  const showToast = (severity, message, undo = null) => setToast({ open: true, severity, message, undo });
  const closeToast = () => setToast((prev) => ({ ...prev, open: false }));

  // Runs one change and shows the result. `message` and `undo` are optional.
  async function run(note, change, message, undo) {
    try {
      notes.place(await change());
      if (message) showToast("success", message, undo && (() => run(note, undo)));
      else closeToast();
    } catch (err) {
      if (err.isMissing) notes.remove(note.id);
      showToast("error", err.message);
    }
  }

  // Errors from these are shown by the form that called them, which also
  // keeps what was typed.
  async function addNote(newNote) {
    const saved = await api.createNote({ ...newNote, labelIds: label ? [label.id] : [] });
    notes.place(saved);
    setQuery(""); // Otherwise a search could hide the note just saved.
    showToast("success", "Note saved");
  }

  async function saveNote(changes) {
    try {
      notes.place(await api.updateNote(changes));
    } catch (err) {
      if (err.latest) notes.place(err.latest); // Keep the card behind up to date.
      throw err;
    }
    editor.close();
    showToast("success", "Changes saved");
  }

  async function organize(note, change) {
    notes.place(await api.organizeNote(note.id, change));
  }

  async function removeLabel(id) {
    await labels.remove(id);
    notes.map((n) => ({ ...n, label_ids: n.label_ids.filter((l) => l !== id) }));
    if (id === labelId) navigate("/");
  }

  const actions = {
    open: editor.show,
    chooseColor: colorDialog.show,
    chooseLabels: labelsDialog.show,
    deleteForever: deleteDialog.show,

    togglePin: (note) => run(note, () => api.organizeNote(note.id, { pinned: !note.pinned })),

    toggleArchive: (note) =>
      run(
        note,
        () => api.organizeNote(note.id, { archived: !note.archived }),
        note.archived ? "Note moved out of the archive" : "Note archived",
        () => api.organizeNote(note.id, { archived: note.archived, pinned: note.pinned })
      ),

    trash: (note) => {
      editor.close();
      return run(note, () => api.trashNote(note.id), "Note moved to the trash", () => api.restoreNote(note.id));
    },

    restore: (note) => {
      editor.close();
      return run(note, () => api.restoreNote(note.id), "Note restored", () => api.trashNote(note.id));
    },
  };

  async function confirmDelete(dialog, change, message) {
    setDeleting(true);
    try {
      await change();
      showToast("success", message);
    } catch (err) {
      showToast("error", err.message);
    }
    setDeleting(false);
    dialog.close();
  }

  const deleteForever = () =>
    confirmDelete(
      deleteDialog,
      async () => {
        const { id } = deleteDialog.note;
        try {
          await api.deleteForever(id);
        } catch (err) {
          if (!err.isMissing) throw err; // Already gone, which is what was asked for.
        }
        notes.remove(id);
      },
      "Note deleted for good"
    );

  const emptyTrash = () =>
    confirmDelete(
      emptyDialog,
      async () => {
        await api.emptyTrash();
        await notes.reload();
      },
      "Trash emptied"
    );

  if (!isLoaded) {
    return (
      <Box role="status" aria-label="Loading" sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  const renderList = (list, name, headingLevel) => (
    <Box component="ul" aria-label={name} sx={{ ...layoutStyle(layout), listStyle: "none", m: 0, p: 0 }}>
      {list.map((note) => (
        <Note
          key={note.id}
          note={note}
          labels={labels.labels}
          headingLevel={headingLevel}
          isList={layout === "list"}
          actions={actions}
        />
      ))}
    </Box>
  );

  const canCreate = view === "active" && notes.status === "ready" && !isUnknownLabel;
  const deletingTitle = deleteDialog.note?.title.trim();

  return (
    <>
      <Header query={query} onQueryChange={setQuery} onMenuOpen={() => setMenuOpen(true)} />
      <Box sx={{ display: "flex" }}>
        <Sidebar
          isOpen={isMenuOpen}
          onClose={() => setMenuOpen(false)}
          labels={labels.labels}
          labelStatus={labels.status}
          onRetry={labels.reload}
          onEditLabels={() => {
            setMenuOpen(false);
            setManagingLabels(true);
          }}
        />
        <Container component="main" maxWidth="lg" sx={{ flex: 1, minWidth: 0, pt: 3, pb: 10 }}>
          <CreateArea onAdd={addNote} isHidden={!canCreate} />

          {notes.status === "loading" && (
            <Box role="status" aria-label="Loading notes">
              <Skeleton variant="rounded" height={64} sx={{ mb: 5 }} />
              <Box sx={layoutStyle(layout)}>
                {[0, 1, 2, 3].map((n) => (
                  <Skeleton key={n} variant="rounded" height={layout === "list" ? 110 : 190} />
                ))}
              </Box>
            </Box>
          )}

          {notes.status === "error" && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={notes.reload}>
                  Try again
                </Button>
              }
            >
              {notes.error}
            </Alert>
          )}

          {notes.status === "ready" && isUnknownLabel && (
            <Message title="This label no longer exists" heading="h1">
              Its notes are still in your list.
              <Box sx={{ mt: 2 }}>
                <Button variant="outlined" onClick={() => navigate("/")}>Show all notes</Button>
              </Box>
            </Message>
          )}

          {notes.status === "ready" && !isUnknownLabel && (
            <>
              {inView.length > 0 && (
                <NotesToolbar
                  title={isSearching ? `Search in ${title}` : title}
                  shown={visible.length}
                  total={inView.length}
                  isSearching={isSearching}
                  sort={sort}
                  onSortChange={setSort}
                  view={layout}
                  onViewChange={setLayout}
                />
              )}
              {view === "trash" && inView.length > 0 && (
                <Alert
                  severity="info"
                  sx={{ mb: 2 }}
                  action={
                    <Button color="inherit" size="small" onClick={() => emptyDialog.show(null)}>
                      Empty trash
                    </Button>
                  }
                >
                  Notes here are deleted for good when their time runs out. Restore a note to edit it.
                </Alert>
              )}

              {pinned.length > 0 && (
                <>
                  <Typography variant="h2" sx={{ mb: 1.5 }}>Pinned</Typography>
                  {renderList(pinned, "Pinned notes", "h3")}
                  {others.length > 0 && <Typography variant="h2" sx={{ mt: 4, mb: 1.5 }}>Other notes</Typography>}
                </>
              )}
              {others.length > 0 && renderList(others, "Notes", pinned.length > 0 ? "h3" : "h2")}

              {inView.length === 0 &&
                (labelId ? (
                  <Message title={`No notes labeled “${title}”`} heading="h1">
                    Write one above, or add this label from a note’s menu.
                  </Message>
                ) : (
                  <Message title={VIEWS[view].empty} heading="h1">{VIEWS[view].hint}</Message>
                ))}
              {inView.length > 0 && visible.length === 0 && (
                <Message title={`Nothing matches “${query.trim()}”`}>
                  Check the spelling or try fewer words.
                  <Box sx={{ mt: 2 }}>
                    <Button variant="outlined" onClick={() => setQuery("")}>Clear search</Button>
                  </Box>
                </Message>
              )}
            </>
          )}
        </Container>
      </Box>

      <NoteDialog
        key={`editor-${editor.key}`}
        note={editor.note}
        open={editor.open}
        onClose={editor.close}
        onSave={saveNote}
        onDelete={actions.trash}
        onRestore={actions.restore}
      />
      <ColorDialog
        key={`color-${colorDialog.key}`}
        note={colorDialog.note}
        open={colorDialog.open}
        onClose={colorDialog.close}
        onOrganize={organize}
      />
      <NoteLabelsDialog
        key={`labels-${labelsDialog.key}`}
        note={labelsDialog.note}
        open={labelsDialog.open}
        labels={labels.labels}
        onClose={labelsDialog.close}
        onCreateLabel={labels.create}
        onOrganize={organize}
      />
      <ManageLabelsDialog
        open={isManagingLabels}
        labels={labels.labels}
        onClose={() => setManagingLabels(false)}
        onCreate={labels.create}
        onUpdate={labels.update}
        onDelete={removeLabel}
      />
      <ConfirmDialog
        open={deleteDialog.open}
        title="Delete this note for good?"
        text={`${deletingTitle ? `“${deletingTitle}”` : "This untitled note"} cannot be restored after this.`}
        confirmLabel={isDeleting ? "Deleting…" : "Delete for good"}
        isBusy={isDeleting}
        onCancel={deleteDialog.close}
        onConfirm={deleteForever}
      />
      <ConfirmDialog
        open={emptyDialog.open}
        title="Empty the trash?"
        text="Every note in the trash will be deleted for good. You can’t undo this."
        confirmLabel={isDeleting ? "Deleting…" : "Empty trash"}
        isBusy={isDeleting}
        onCancel={emptyDialog.close}
        onConfirm={emptyTrash}
      />
      <Snackbar
        open={toast.open}
        autoHideDuration={toast.severity === "error" || toast.undo ? 8000 : 3500}
        onClose={(event, reason) => reason !== "clickaway" && closeToast()}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={toast.undo ? undefined : closeToast}
          action={
            toast.undo && (
              <Button color="inherit" size="small" onClick={toast.undo}>
                Undo
              </Button>
            )
          }
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  );
}

export default App;
