import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { countFilters, NO_FILTERS } from "../filters";
import { insideOf } from "../folders";
import { useDebounced } from "../hooks/useDebounced";
import { useFolders } from "../hooks/useFolders";
import { useLabels } from "../hooks/useLabels";
import { useNotes } from "../hooks/useNotes";
import { dayRange, sortNotes, SORTS } from "../notesView";
import { usePreference } from "../preferences";
import ColorDialog from "./ColorDialog";
import ConfirmDialog from "./ConfirmDialog";
import FilterMenu from "./FilterMenu";
import Header from "./Header";
import LoadMore from "./LoadMore";
import ManageFoldersDialog from "./ManageFoldersDialog";
import ManageLabelsDialog from "./ManageLabelsDialog";
import NewNoteButton from "./NewNoteButton";
import Note from "./Note";
import NoteDialog from "./NoteDialog";
import NoteFolderDialog from "./NoteFolderDialog";
import NoteLabelsDialog from "./NoteLabelsDialog";
import NotesToolbar from "./NotesToolbar";
import Sidebar from "./Sidebar";
import TemplateDialog from "./TemplateDialog";

const layoutStyle = (layout) => ({
  display: "grid",
  gap: 2,
  gridTemplateColumns: layout === "list" ? "1fr" : "repeat(auto-fill, minmax(min(100%, 270px), 1fr))",
});

const VIEWS = {
  active: { title: "Your notes", empty: "No notes yet", hint: "Write your first one with the button above." },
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

// Which list the address points to. Labels and folders show active notes.
function useView() {
  const isArchive = useMatch("/archive");
  const isTrash = useMatch("/trash");
  const labelId = useMatch("/label/:labelId")?.params.labelId ?? null;
  const folderId = useMatch("/folder/:folderId")?.params.folderId ?? null;
  return { view: isTrash ? "trash" : isArchive ? "archive" : "active", labelId, folderId };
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

// Gives each function in `actions` a version that never changes but always
// runs the newest one, so cards need no redraw when App does.
function useStableActions(actions) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  const [stable] = useState(() =>
    Object.fromEntries(Object.keys(actions).map((name) => [name, (...args) => latest.current[name](...args)]))
  );
  return stable;
}

function App() {
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const currentUser = isLoaded && isSignedIn ? userId : null;
  const { view, labelId, folderId } = useView();
  const labels = useLabels(currentUser);
  const folders = useFolders(currentUser);
  const folderIds = useMemo(() => insideOf(folders.folders, folderId), [folders.folders, folderId]);

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = usePreference("notes.sort", Object.keys(SORTS), "newest");
  const [layout, setLayout] = usePreference("notes.view", ["grid", "list"], "grid");
  // Waits for a pause in typing. An emptied box takes effect at once.
  const settled = useDebounced(query.trim(), 250);
  const search = query.trim() && settled;
  const listed = useMemo(
    () => ({
      view: view === "active" && filters.withArchive ? "all" : view,
      label: labelId,
      folder: folderId,
      q: search,
      sort,
      ...dayRange(filters),
    }),
    [view, labelId, folderId, search, sort, filters]
  );
  const notes = useNotes(listed, currentUser, (id) => folderIds.has(id));

  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isManagingLabels, setManagingLabels] = useState(false);
  const [isManagingFolders, setManagingFolders] = useState(false);
  const [isChoosingTemplate, setChoosingTemplate] = useState(false);
  const [template, setTemplate] = useState(null); // For the note being started.
  const editor = useDialog();
  const colorDialog = useDialog();
  const labelsDialog = useDialog();
  const folderDialog = useDialog();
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
    setFilters(NO_FILTERS);
    window.scrollTo?.(0, 0);
  }, [view, labelId, folderId]);

  const label = labels.labels.find((l) => l.id === labelId);
  const folder = folders.folders.find((f) => f.id === folderId);
  const isUnknownLabel = labelId !== null && labels.status === "ready" && !label;
  const isUnknownFolder = folderId !== null && folders.status === "ready" && !folder;
  const unknown = isUnknownLabel ? "label" : isUnknownFolder ? "folder" : null;
  const isFiltered = search !== "" || countFilters(filters) > 0;
  const sorted = useMemo(() => sortNotes(notes.notes, sort), [notes.notes, sort]);
  const pinned = listed.view === "active" ? sorted.filter((n) => n.pinned) : [];
  const others = pinned.length > 0 ? sorted.filter((n) => !n.pinned) : sorted;
  let { title } = VIEWS[view];
  if (labelId) title = label?.name ?? "Label";
  if (folderId) title = folder?.fullName ?? "Folder";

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

  // Every save in the editor lands here, so the card behind keeps up.
  const { place } = notes;
  const handleSaved = useCallback((note) => place(note), [place]);

  function startNote(chosen = null) {
    setChoosingTemplate(false);
    setTemplate(chosen);
    // A search or filter could hide the new note.
    setQuery("");
    setFilters(NO_FILTERS);
    editor.show(null);
  }

  function clearSearch() {
    setQuery("");
    setFilters(NO_FILTERS);
  }

  // Errors are shown by the dialog that called this.
  async function organize(note, change) {
    notes.place(await api.organizeNote(note.id, change));
  }

  async function removeLabel(id) {
    await labels.remove(id);
    notes.map((n) => ({ ...n, label_ids: n.label_ids.filter((l) => l !== id) }));
    if (id === labelId) navigate("/");
  }

  async function removeFolder(id) {
    const { removed, movedTo } = await folders.remove(id);
    notes.map((n) => (removed.has(n.folder_id) ? { ...n, folder_id: movedTo } : n));
    if (removed.has(folderId)) navigate(movedTo ? `/folder/${movedTo}` : "/");
  }

  const actions = {
    open: editor.show,
    chooseColor: colorDialog.show,
    chooseLabels: labelsDialog.show,
    chooseFolder: folderDialog.show,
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

  const cardActions = useStableActions(actions);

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
        notes.reload();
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

  const folderNames = new Map(folders.folders.map((f) => [f.id, f.fullName]));
  const renderList = (list, name, headingLevel) => (
    <Box component="ul" aria-label={name} sx={{ ...layoutStyle(layout), listStyle: "none", m: 0, p: 0 }}>
      {list.map((note) => (
        <Note
          key={note.id}
          note={note}
          labels={labels.labels}
          folderName={note.folder_id === folderId ? "" : folderNames.get(note.folder_id)}
          headingLevel={headingLevel}
          isList={layout === "list"}
          showArchived={listed.view === "all"}
          actions={cardActions}
        />
      ))}
    </Box>
  );

  const canCreate = view === "active" && notes.status === "ready" && !unknown;
  const deletingTitle = deleteDialog.note?.title.trim();

  return (
    <>
      <Header query={query} onQueryChange={setQuery} onMenuOpen={() => setMenuOpen(true)} />
      <Box sx={{ display: "flex" }}>
        <Sidebar
          isOpen={isMenuOpen}
          onClose={() => setMenuOpen(false)}
          labels={labels}
          folders={folders}
          onEditLabels={() => {
            setMenuOpen(false);
            setManagingLabels(true);
          }}
          onEditFolders={() => {
            setMenuOpen(false);
            setManagingFolders(true);
          }}
        />
        <Container component="main" maxWidth="lg" sx={{ flex: 1, minWidth: 0, pt: 3, pb: 10 }}>
          {canCreate && <NewNoteButton onWrite={() => startNote()} onTemplates={() => setChoosingTemplate(true)} />}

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

          {notes.status === "ready" && unknown && (
            <Message title={`This ${unknown} no longer exists`} heading="h1">
              Its notes are still in your list.
              <Box sx={{ mt: 2 }}>
                <Button variant="outlined" onClick={() => navigate("/")}>Show all notes</Button>
              </Box>
            </Message>
          )}

          {notes.status === "ready" && !unknown && (
            <>
              {(sorted.length > 0 || isFiltered) && (
                <NotesToolbar
                  title={isFiltered ? `Search in ${title}` : title}
                  total={notes.total}
                  isFiltered={isFiltered}
                  filter={<FilterMenu filters={filters} canIncludeArchive={view === "active"} onChange={setFilters} />}
                  sort={sort}
                  onSortChange={setSort}
                  view={layout}
                  onViewChange={setLayout}
                />
              )}
              {view === "trash" && sorted.length > 0 && (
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
              {notes.hasMore && (
                <LoadMore isLoading={notes.isLoadingMore} error={notes.moreError} onLoad={notes.loadMore} />
              )}

              {sorted.length === 0 && isFiltered && (
                <Message title={search ? `Nothing matches “${search}”` : "Nothing matches these filters"}>
                  {search ? "Check the spelling or try fewer words." : "Try a wider range of dates."}
                  <Box sx={{ mt: 2 }}>
                    <Button variant="outlined" onClick={clearSearch}>Show all notes</Button>
                  </Box>
                </Message>
              )}
              {sorted.length === 0 &&
                !isFiltered &&
                (labelId || folderId ? (
                  <Message title={labelId ? `No notes labeled “${title}”` : `No notes in “${title}”`} heading="h1">
                    Write one above, or use the menu of a note you already have.
                  </Message>
                ) : (
                  <Message title={VIEWS[view].empty} heading="h1">{VIEWS[view].hint}</Message>
                ))}
            </>
          )}
        </Container>
      </Box>

      {editor.key > 0 && (
        <NoteDialog
          key={`editor-${editor.key}`}
          noteId={editor.note?.id ?? null}
          start={{ labelIds: label ? [label.id] : [], folderId: folder?.id ?? null, template }}
          labels={labels.labels}
          folders={folders.folders}
          onCreateLabel={labels.create}
          onCreateFolder={folders.create}
          isTrashed={Boolean(editor.note?.trashed_at)}
          open={editor.open}
          onClose={editor.close}
          onSaved={handleSaved}
          onTrash={actions.trash}
          onRestore={actions.restore}
        />
      )}
      <ColorDialog
        key={`color-${colorDialog.key}`}
        note={colorDialog.note}
        open={colorDialog.open}
        onClose={colorDialog.close}
        onOrganize={organize}
      />
      <NoteLabelsDialog
        key={`labels-${labelsDialog.key}`}
        labelIds={labelsDialog.note?.label_ids}
        open={labelsDialog.open}
        labels={labels.labels}
        onClose={labelsDialog.close}
        onCreateLabel={labels.create}
        onSave={(labelIds) => organize(labelsDialog.note, { labelIds })}
      />
      <NoteFolderDialog
        key={`folder-${folderDialog.key}`}
        folderId={folderDialog.note?.folder_id}
        open={folderDialog.open}
        folders={folders.folders}
        onClose={folderDialog.close}
        onCreateFolder={folders.create}
        onSave={(id) => organize(folderDialog.note, { folderId: id })}
      />
      <TemplateDialog open={isChoosingTemplate} onClose={() => setChoosingTemplate(false)} onChoose={startNote} />
      <ManageFoldersDialog
        open={isManagingFolders}
        folders={folders.folders}
        onClose={() => setManagingFolders(false)}
        onCreate={folders.create}
        onUpdate={folders.update}
        onDelete={removeFolder}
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
