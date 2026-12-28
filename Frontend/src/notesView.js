export const SORTS = {
  newest: "Newest first",
  oldest: "Oldest first",
  edited: "Recently edited",
  title: "Title A to Z",
};

const time = (note) => new Date(note.created_at).getTime() || 0;

const editedTime = (note) => new Date(note.updated_at ?? note.created_at).getTime() || 0;

export const wasEdited = (note) => note.revision > 0;

const COMPARE = {
  newest: (a, b) => time(b) - time(a),
  oldest: (a, b) => time(a) - time(b),
  edited: (a, b) => editedTime(b) - editedTime(a),
  // Untitled notes go last.
  title: (a, b) =>
    !a.title.trim() - !b.title.trim() ||
    a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true }),
};

// Every word typed must appear somewhere in the title or content.
export function selectNotes(notes, query, sort) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return notes
    .filter((note) => {
      const text = `${note.title}\n${note.content}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort(COMPARE[sort]);
}

export function formatDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
