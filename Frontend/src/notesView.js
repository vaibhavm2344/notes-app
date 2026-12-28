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

// The server refuses longer text. These match Backend/models/Note.js.
const TITLE_MAX = 300;
const CONTENT_MAX = 50_000;

// Says which part is too long, or returns "" when the note fits.
export function lengthProblem({ title, content }) {
  const tooLong = (name, length, max) =>
    `The ${name} is ${(length - max).toLocaleString()} characters over the limit of ${max.toLocaleString()}.`;
  if (title.length > TITLE_MAX) return tooLong("title", title.length, TITLE_MAX);
  if (content.length > CONTENT_MAX) return tooLong("note", content.length, CONTENT_MAX);
  return "";
}

export function timeLeft(purgeAt) {
  const days = Math.ceil((new Date(purgeAt) - Date.now()) / (24 * 60 * 60 * 1000));
  if (!Number.isFinite(days)) return "";
  if (days <= 1) return "Deleted for good within a day";
  return `Deleted for good in ${days} days`;
}

export function formatDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
