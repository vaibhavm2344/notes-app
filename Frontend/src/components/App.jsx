import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Fab from "@mui/material/Fab";
import useMediaQuery from "@mui/material/useMediaQuery";
import * as api from "../api";
import { keepDraft, newKey, newNoteId } from "../drafts";
import { countFilters, NO_FILTERS } from "../filters";
import { insideOf } from "../folders";
import { useCounts } from "../hooks/useCounts";
import { useDebounced } from "../hooks/useDebounced";
import { useDraftSync } from "../hooks/useDraftSync";
import { useFolders } from "../hooks/useFolders";
import { useLabels } from "../hooks/useLabels";
import { useNotes } from "../hooks/useNotes";
import { useRecentSearches } from "../hooks/useRecentSearches";
import { dayRange, sortNotes, SORTS, toWords } from "../notesView";
import { usePreference } from "../preferences";
import { aboveHomeBar, besideEdge, SIZES } from "../tokens";
import AppHeader from "./AppHeader";
import AppSidebar from "./AppSidebar";
import ColorMenu from "./ColorMenu";
import ConfirmDialog from "./ConfirmDialog";
import FilterMenu from "./FilterMenu";
import FolderMenu from "./FolderMenu";
import HelpDialog from "./HelpDialog";
import LabelMenu from "./LabelMenu";
import LayoutToggle from "./LayoutToggle";
import NoteEditor from "./NoteEditor";
import NotesPage from "./NotesPage";
import PlaceDialogs from "./PlaceDialogs";
import QuickFilters from "./QuickFilters";
import SettingsDialog from "./SettingsDialog";
import SortMenu from "./SortMenu";
import TemplateDialog from "./TemplateDialog";
import ToastNotification from "./ToastNotification";
import UnsavedNotice from "./UnsavedNotice";

const NEW = "new"; // In place of an ID in the address of a note.
const TITLES = { active: "All notes", pinned: "Pinned", archive: "Archive", trash: "Trash" };

// Which list an address points to. Labels and folders show active notes.
function readPlace(path) {
  const find = (pattern) => matchPath(pattern, path)?.params;
  const view = ["pinned", "archive", "trash"].find((name) => path === `/${name}`) ?? "active";
  return { view, labelId: find("/label/:id")?.id ?? null, folderId: find("/folder/:id")?.id ?? null };
}

// The list, and the note that is open on top of it, if any. The list stays the
// same while a note is open. A `session` lasts from opening a note to closing
// it, also when a new note gets its real address on the way.
function useAddress() {
  const location = useLocation();
  const noteId = matchPath("/note/:id", location.pathname)?.params.id ?? null;
  const [listPath, setListPath] = useState("/");
  const [session, setSession] = useState(null);
  const count = useRef(0);

  // Changes state while drawing, so nothing is drawn with the old one.
  if (noteId === null) {
    if (listPath !== location.pathname) setListPath(location.pathname);
    if (session) setSession(null);
  } else if (session?.noteId !== noteId && session?.createdId !== noteId) {
    count.current += 1;
    setSession({ key: count.current, noteId, createdId: null, start: location.state?.start });
  }

  const place = useMemo(() => readPlace(listPath), [listPath]);
  const cameFromList = Boolean(location.state?.cameFromList);
  return { place, listPath, cameFromList, session, setCreated: (id) => setSession((prev) => ({ ...prev, createdId: id })) };
}

// Panels and dialogs keep what they show while closing, and get a new key each
// time they open, so they always start fresh.
function useDialog() {
  const [state, setState] = useState({ open: false, key: 0 });
  return {
    ...state,
    show: (values) => setState((prev) => ({ ...values, open: true, key: prev.key + 1 })),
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
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const { isLoaded, isSignedIn, userId } = useAuth();
  const currentUser = isLoaded && isSignedIn ? userId : null;
  const { place, listPath, cameFromList, session, setCreated } = useAddress();
  const { view, labelId, folderId } = place;
  const labels = useLabels(currentUser);
  const folders = useFolders(currentUser);
  const { counts, refresh: refreshCounts } = useCounts(currentUser);
  const recent = useRecentSearches(currentUser);

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = usePreference("notes.sort", Object.keys(SORTS), "edited");
  const [layout, setLayout] = usePreference("notes.view", ["grid", "list"], "grid");
  const [density, setDensity] = usePreference("notes.density", ["comfortable", "compact"], "comfortable");
  // Waits for a pause in typing. An emptied box takes effect at once.
  const settled = useDebounced(query.trim(), 250);
  const search = query.trim() && settled;
  const words = useMemo(() => toWords(search), [search]);
  const listedFolder = folderId ?? filters.folder;
  const listed = useMemo(
    () => ({
      view: view === "active" && filters.withArchive ? "all" : view === "pinned" ? "active" : view,
      pinned: view === "pinned" || filters.pinned ? "true" : "",
      label: [...new Set([labelId, ...filters.labels])].filter(Boolean).join(","),
      folder: listedFolder,
      has: [filters.files && "file", filters.type].filter(Boolean).join(","),
      q: search,
      sort,
      ...(filters.from || filters.to ? { by: filters.by, ...dayRange(filters) } : {}),
    }),
    [view, labelId, listedFolder, search, sort, filters]
  );
  const folderIds = useMemo(() => insideOf(folders.folders, listedFolder), [folders.folders, listedFolder]);
  const notes = useNotes(listed, { userId: currentUser, place: listPath, isInFolder: (id) => folderIds.has(id) });

  const [isMenuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState(null); // templates | settings | help
  const colorMenu = useDialog();
  const labelMenu = useDialog();
  const folderMenu = useDialog();
  const placeDialog = useDialog();
  const deleteDialog = useDialog();
  const emptyDialog = useDialog();
  const [isDeleting, setDeleting] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: "success", message: "", undo: null });

  useEffect(() => {
    if (isLoaded && !isSignedIn) navigate("/login");
  }, [isLoaded, isSignedIn, navigate]);

  // Each list starts at the top with all its notes.
  useEffect(() => {
    setQuery("");
    setFilters(NO_FILTERS);
    window.scrollTo?.(0, 0);
  }, [listPath]);

  // After a note is closed, the list is where it was, and so is the keyboard.
  const leftAt = useRef(null);
  const isEditing = session !== null;
  useLayoutEffect(() => {
    if (isEditing || !leftAt.current) return;
    window.scrollTo?.(0, leftAt.current.y);
    document.getElementById(`note-${leftAt.current.id}`)?.focus({ preventScroll: true });
    leftAt.current = null;
  }, [isEditing]);

  const label = labels.labels.find((l) => l.id === labelId);
  const folder = folders.folders.find((f) => f.id === folderId);
  let unknown = null;
  if (labelId && labels.status === "ready" && !label) unknown = "label";
  if (folderId && folders.status === "ready" && !folder) unknown = "folder";
  const isFiltered = search !== "" || countFilters(filters) > 0;
  const sorted = useMemo(() => sortNotes(notes.notes, sort), [notes.notes, sort]);
  const splitsPinned = view === "active" && listed.view === "active" && !filters.pinned;
  const pinned = splitsPinned ? sorted.filter((n) => n.pinned) : [];
  const others = pinned.length > 0 ? sorted.filter((n) => !n.pinned) : sorted;
  let title = TITLES[view];
  if (labelId) title = label?.name ?? "Label";
  if (folderId) title = folder?.fullName ?? "Folder";

  useEffect(() => {
    if (!isEditing) document.title = `${title} | Notes`;
  }, [title, isEditing]);

  const showToast = (severity, message, undo = null) => setToast({ open: true, severity, message, undo });
  const closeToast = () => setToast((prev) => ({ ...prev, open: false }));

  // Runs one change and shows the result. `message` and `undo` are optional.
  async function run(note, change, message, undo) {
    try {
      notes.place(await change());
      refreshCounts();
      if (message) showToast("success", message, undo && (() => run(note, undo)));
      else closeToast();
    } catch (err) {
      if (err.isMissing) notes.remove(note.id);
      showToast("error", err.message);
    }
  }

  // Every save in the editor lands here, so the list behind keeps up. The
  // sidebar's numbers change only when a note is made or moved.
  const { place: placeNote } = notes;
  const handleSaved = useCallback(
    (note, { isMoved }) => {
      placeNote(note, { isNewHere: isMoved });
      if (isMoved) refreshCounts();
    },
    [placeNote, refreshCounts]
  );

  // Notes that were closed, or lost in a crash, before they reached the server.
  const sync = useDraftSync({
    userId: currentUser,
    isActive: !isEditing,
    onSent(note) {
      placeNote(note, { isNewHere: note.revision === 0 });
      refreshCounts();
    },
  });

  function openNote(note) {
    if (query) recent.remember(query);
    leftAt.current = { id: note.id, y: window.scrollY };
    navigate(`/note/${note.id}`, { state: { cameFromList: true } });
  }

  // The key goes into the browser's history, so reloading the page finds the
  // text that was kept under it.
  function startNote(template) {
    setOpen(null);
    clearSearch(); // It could hide the new note.
    openNew({ clientKey: newKey(), labelIds: label ? [label.id] : [], folderId: folder?.id ?? null, template });
  }

  function openNew(start, options) {
    leftAt.current = { id: newNoteId(start.clientKey), y: 0 };
    navigate(`/note/${NEW}`, { state: { cameFromList: true, start }, ...options });
  }

  // Opens a note whose text is only in this browser, which then saves it.
  function openDraft(draft) {
    if (!draft.clientKey) return openNote({ id: draft.id });
    openNew({
      clientKey: draft.clientKey,
      labelIds: (draft.labelIds ?? []).filter((id) => labels.labels.some((l) => l.id === id)),
      folderId: folders.folders.some((f) => f.id === draft.folderId) ? draft.folderId : null,
    });
  }

  function rescueText(text) {
    const clientKey = newKey();
    const { labelIds, folderId: inFolder } = text;
    keepDraft(currentUser, newNoteId(clientKey), { ...text, clientKey });
    openNew({ clientKey, labelIds: labelIds ?? [], folderId: inFolder ?? null }, { replace: true });
  }

  // Going back, where possible, keeps the browser's own Back button sensible.
  const closeNote = () => (cameFromList ? navigate(-1) : navigate(listPath));

  function handleCreated(id) {
    setCreated(id);
    leftAt.current = { id, y: 0 };
    navigate(`/note/${id}`, { replace: true, state: { cameFromList } });
  }

  function clearSearch() {
    setQuery("");
    setFilters(NO_FILTERS);
  }

  // Errors are shown by the panel that called this.
  async function organize(note, change) {
    notes.place(await api.organizeNote(note.id, change));
    refreshCounts();
  }

  async function removeLabel(id) {
    try {
      await labels.remove(id);
    } catch (err) {
      return showToast("error", err.message);
    }
    notes.map((n) => ({ ...n, label_ids: n.label_ids.filter((l) => l !== id) }));
    setFilters((prev) => ({ ...prev, labels: prev.labels.filter((l) => l !== id) }));
    if (id === labelId) navigate("/");
  }

  async function removeFolder(id) {
    let result;
    try {
      result = await folders.remove(id);
    } catch (err) {
      return showToast("error", err.message);
    }
    const { removed, movedTo } = result;
    notes.map((n) => (removed.has(n.folder_id) ? { ...n, folder_id: movedTo } : n));
    setFilters((prev) => (removed.has(prev.folder) ? { ...prev, folder: "" } : prev));
    refreshCounts();
    if (removed.has(folderId)) navigate(movedTo ? `/folder/${movedTo}` : "/");
  }

  const actions = {
    open: openNote,
    chooseColor: (note, at) => colorMenu.show({ note, at }),
    chooseLabels: (note, at) => labelMenu.show({ note, at }),
    chooseFolder: (note, at) => folderMenu.show({ note, at }),
    deleteForever: (note) => deleteDialog.show({ note }),

    togglePin: (note) => run(note, () => api.organizeNote(note.id, { pinned: !note.pinned })),

    toggleArchive: (note) =>
      run(
        note,
        () => api.organizeNote(note.id, { archived: !note.archived }),
        note.archived ? "Note moved out of the archive" : "Note archived",
        () => api.organizeNote(note.id, { archived: note.archived, pinned: note.pinned })
      ),

    trash: (note) => run(note, () => api.trashNote(note.id), "Note moved to the trash", () => api.restoreNote(note.id)),

    restore: (note) => run(note, () => api.restoreNote(note.id), "Note restored", () => api.trashNote(note.id)),
  };

  const cardActions = useStableActions(actions);

  async function confirmDelete(dialog, change, message) {
    setDeleting(true);
    try {
      await change();
      refreshCounts();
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
      <Box role="status" aria-label="Loading" sx={{ display: "grid", placeItems: "center", minHeight: "100dvh" }}>
        <CircularProgress />
      </Box>
    );
  }

  const canCreate = view === "active" && !unknown;
  const deletingTitle = deleteDialog.note?.title.trim();
  const sortMenu = <SortMenu value={sort} onChange={setSort} />;
  const layoutToggle = <LayoutToggle value={layout} onChange={setLayout} />;
  const filterMenu = (children) => (
    <FilterMenu filters={filters} place={place} labels={labels.labels} folders={folders.folders} isCompact={isPhone} onChange={setFilters}>
      {children}
    </FilterMenu>
  );

  return (
    <>
      {isEditing ? (
        <NoteEditor
          key={session.key}
          noteId={session.noteId === NEW ? null : session.noteId}
          userId={currentUser}
          start={session.start}
          isPhone={isPhone}
          labels={labels}
          folders={folders}
          onCreated={handleCreated}
          onSaved={handleSaved}
          onClose={closeNote}
          onTrash={actions.trash}
          onRestore={actions.restore}
          onRescue={rescueText}
          onKept={sync.left}
          onNotify={showToast}
        />
      ) : (
        <Box sx={{ display: "flex" }}>
          <AppSidebar
            isOpen={isMenuOpen}
            userId={currentUser}
            onClose={() => setMenuOpen(false)}
            labels={labels}
            folders={folders}
            counts={counts}
            edit={(kind, item = null, parentId = null) => placeDialog.show({ kind, item, parentId })}
            onTemplates={() => setOpen("templates")}
            onSettings={() => setOpen("settings")}
            onHelp={() => setOpen("help")}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <AppHeader
              isPhone={isPhone}
              title={title}
              query={query}
              onQueryChange={setQuery}
              recent={recent}
              canCreate={canCreate}
              onMenuOpen={() => setMenuOpen(true)}
              onNew={() => startNote()}
              onTemplates={() => setOpen("templates")}
              filter={
                isPhone && !unknown && filterMenu(
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>{sortMenu}{layoutToggle}</Box>
                )
              }
            />
            <Box component="main" sx={{ p: { xs: 2, sm: 3, md: `${SIZES.page}px` }, pb: { xs: aboveHomeBar(96), sm: aboveHomeBar(64) }, pr: { xs: besideEdge("right", 16), sm: besideEdge("right", 24), md: besideEdge("right", SIZES.page) }, maxWidth: 1760, mx: "auto" }}>
              <UnsavedNotice sync={sync} onOpen={openDraft} />
              <NotesPage
                place={place}
                title={title}
                unknown={unknown}
                notes={notes}
                pinned={pinned}
                others={others}
                isFiltered={isFiltered}
                search={search}
                sort={sort}
                isList={layout === "list"}
                isCompact={density === "compact"}
                isPhone={isPhone}
                labels={labels.labels}
                folderNames={new Map(folders.folders.map((f) => [f.id, f.fullName]))}
                words={words}
                actions={cardActions}
                tools={<>{filterMenu()}{sortMenu}{layoutToggle}</>}
                quickFilters={<QuickFilters filters={filters} onChange={setFilters} />}
                onNew={() => startNote()}
                onShowAll={() => navigate("/")}
                onClearFilters={clearSearch}
                onEmptyTrash={() => emptyDialog.show()}
              />
            </Box>
          </Box>
          {isPhone && canCreate && (
            <Fab
              variant="extended"
              onClick={() => startNote()}
              sx={{ position: "fixed", right: besideEdge("right", 16), bottom: aboveHomeBar(24), gap: 1, borderRadius: 2, fontSize: "1rem", bgcolor: "ui.button", color: "ui.onButton", boxShadow: 3, "&:hover": { bgcolor: "ui.buttonHover" } }}
            >
              <AddIcon />
              New note
            </Fab>
          )}
        </Box>
      )}

      <ColorMenu
        key={`color-${colorMenu.key}`}
        at={colorMenu.open ? colorMenu.at : null}
        color={colorMenu.note?.color}
        onClose={colorMenu.close}
        onChange={(color) => organize(colorMenu.note, { color })}
      />
      <LabelMenu
        key={`labels-${labelMenu.key}`}
        at={labelMenu.open ? labelMenu.at : null}
        labelIds={labelMenu.note?.label_ids}
        labels={labels.labels}
        onClose={labelMenu.close}
        onCreateLabel={labels.create}
        onChange={(labelIds) => organize(labelMenu.note, { labelIds })}
      />
      <FolderMenu
        key={`folder-${folderMenu.key}`}
        at={folderMenu.open ? folderMenu.at : null}
        folderId={folderMenu.note?.folder_id}
        folders={folders.folders}
        onClose={folderMenu.close}
        onCreateFolder={folders.create}
        onChange={(id) => organize(folderMenu.note, { folderId: id })}
      />
      <PlaceDialogs key={`place-${placeDialog.key}`} dialog={placeDialog} folders={folders} labels={labels} onClose={placeDialog.close} onDeleteFolder={removeFolder} onDeleteLabel={removeLabel} />
      <TemplateDialog open={open === "templates"} onClose={() => setOpen(null)} onChoose={startNote} />
      <SettingsDialog
        open={open === "settings"}
        sort={sort}
        onSortChange={setSort}
        layout={layout}
        onLayoutChange={setLayout}
        density={density}
        onDensityChange={setDensity}
        recent={recent}
        onClose={() => setOpen(null)}
      />
      <HelpDialog open={open === "help"} onClose={() => setOpen(null)} />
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
      <ToastNotification toast={toast} onClose={closeToast} />
    </>
  );
}

export default App;
