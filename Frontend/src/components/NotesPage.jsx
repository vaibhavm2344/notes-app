import React from "react";
import ArchiveIcon from "@mui/icons-material/ArchiveOutlined";
import FolderIcon from "@mui/icons-material/FolderOutlined";
import LabelIcon from "@mui/icons-material/LabelOutlined";
import NotesIcon from "@mui/icons-material/DescriptionOutlined";
import PinIcon from "@mui/icons-material/PushPinOutlined";
import SearchIcon from "@mui/icons-material/Search";
import TrashIcon from "@mui/icons-material/DeleteOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useUser } from "@clerk/react";
import EmptyState from "./EmptyState";
import LoadingSkeleton from "./LoadingSkeleton";
import LoadMore from "./LoadMore";
import NoteCard from "./NoteCard";
import NotesGrid from "./NotesGrid";
import NotesList from "./NotesList";
import TimeAgo from "./TimeAgo";

const EMPTY = {
  active: { icon: <NotesIcon />, title: "No notes yet", text: "Write your first note, or start from a template." },
  pinned: { icon: <PinIcon />, title: "Nothing is pinned", text: "Pin the notes you need most, and they stay on top and in this list." },
  archive: { icon: <ArchiveIcon />, title: "The archive is empty", text: "Archive a note to keep it without seeing it every day." },
  trash: { icon: <TrashIcon />, title: "The trash is empty", text: "Deleted notes wait here before they are gone for good." },
};

const plural = (count) => `${count} ${count === 1 ? "note" : "notes"}`;

function greeting(name) {
  const hour = new Date().getHours();
  const part = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}` : part;
}

// A list of notes with its title and tools. `place` says which list this is,
// and `tools` holds the controls for filtering, sorting and layout.
function NotesPage({
  place, title, unknown, notes, pinned, others, isFiltered, search, sort, isList, isPhone, labels, folderNames, words, actions, tools, quickFilters,
  onNew, onShowAll, onClearFilters, onEmptyTrash,
}) {
  const { user } = useUser();
  const { view, folderId, labelId } = place;
  const isHome = view === "active" && !folderId && !labelId;
  const count = pinned.length + others.length;
  const Layout = isList ? NotesList : NotesGrid;
  const newest = isHome && !isFiltered && sort === "edited" && count > 0
    ? [...pinned, ...others].reduce((a, b) => (a.updated_at > b.updated_at ? a : b)).updated_at
    : null;

  if (notes.status === "loading") return <LoadingSkeleton isList={isList} />;
  if (notes.status === "error") {
    return (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={notes.reload}>Try again</Button>}>
        {notes.error}
      </Alert>
    );
  }
  if (unknown) {
    return (
      <EmptyState
        icon={unknown === "label" ? <LabelIcon /> : <FolderIcon />}
        title={`This ${unknown} no longer exists`}
        action={<Button variant="contained" onClick={onShowAll}>Show all notes</Button>}
      >
        Its notes are still in your list.
      </EmptyState>
    );
  }

  const cards = (list, name, headingLevel) => (
    <Layout name={name}>
      {list.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          labels={labels}
          folderName={note.folder_id === folderId ? "" : folderNames.get(note.folder_id)}
          headingLevel={headingLevel}
          isList={isList}
          words={words}
          showArchived={view !== "archive"}
          actions={actions}
        />
      ))}
    </Layout>
  );

  let heading = isHome ? greeting(user?.firstName) : title;
  if (search) heading = "Search results";

  let empty = null;
  if (count === 0 && isFiltered) {
    empty = {
      icon: <SearchIcon />,
      title: search ? `Nothing matches “${search}”` : "Nothing matches these filters",
      text: search ? "Check the spelling, or try fewer words." : "Take away a filter, or try a wider range of dates.",
      action: <Button variant="outlined" onClick={onClearFilters}>Show all notes</Button>,
    };
  } else if (count === 0) {
    empty = EMPTY[view];
    if (labelId) empty = { icon: <LabelIcon />, title: `No notes labeled “${title}”`, text: "Write one here, or use the menu of a note you already have." };
    if (folderId) empty = { icon: <FolderIcon />, title: `No notes in “${title}”`, text: "Write one here, or use the menu of a note you already have." };
    if (view === "active") empty = { ...empty, action: <Button variant="contained" onClick={onNew}>Write a note</Button> };
  }

  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 2, mb: { xs: 1.5, sm: 2.25 } }}>
        <Box sx={{ flex: "1 1 260px", minWidth: 0 }}>
          {!isPhone && <Typography variant="h1" sx={{ overflowWrap: "anywhere" }}>{heading}</Typography>}
          <Typography variant="body2" color="text.secondary" sx={{ mt: { sm: 0.5 } }}>
            <span role="status">{isFiltered ? `${plural(notes.total)} found` : plural(notes.total)}</span>
            {newest && <>, last edited <Box component="span" sx={{ "& time": { textTransform: "lowercase" } }}><TimeAgo value={newest} /></Box></>}
          </Typography>
        </Box>
        {!isPhone && <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>{tools}</Box>}
      </Box>
      {!isPhone && view !== "trash" && <Box sx={{ mb: 3 }}>{quickFilters}</Box>}

      {view === "trash" && count > 0 && (
        <Alert
          severity="info"
          sx={{ mb: 2, borderRadius: 1.5 }}
          action={<Button color="inherit" size="small" onClick={onEmptyTrash}>Empty trash</Button>}
        >
          Notes here are deleted for good when their time runs out. Restore a note to edit it.
        </Alert>
      )}

      {pinned.length > 0 && (
        <>
          <Typography variant="h2" sx={{ mb: 1.5 }}>Pinned</Typography>
          {cards(pinned, "Pinned notes", "h3")}
          {others.length > 0 && (
            <Typography variant="h2" sx={{ mt: 3.5, mb: 1.5 }}>{sort === "edited" ? "Recent" : "Other notes"}</Typography>
          )}
        </>
      )}
      {others.length > 0 && cards(others, "Notes", pinned.length > 0 ? "h3" : "h2")}
      {notes.hasMore && <LoadMore isLoading={notes.isLoadingMore} error={notes.moreError} onLoad={notes.loadMore} />}
      {empty && <EmptyState icon={empty.icon} title={empty.title} action={empty.action}>{empty.text}</EmptyState>}
    </>
  );
}

export default NotesPage;
