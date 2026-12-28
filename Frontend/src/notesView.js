export const SORTS = {
  edited: "Recently edited",
  newest: "Newest first",
  oldest: "Oldest first",
  title: "Title A to Z",
};

const time = (value) => new Date(value).getTime() || 0;
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export const wasEdited = (note) => note.revision > 0;

// The same key as the server uses: capitals A to Z are ignored.
const titleKey = (note) => note.title.trim().replace(/[A-Z]/g, (letter) => letter.toLowerCase());

// These match the order the server pages in, so a changed note can be put in
// its place without loading the list again.
const COMPARE = {
  newest: (a, b) => time(b.created_at) - time(a.created_at) || compare(b.id, a.id),
  oldest: (a, b) => time(a.created_at) - time(b.created_at) || compare(a.id, b.id),
  edited: (a, b) => time(b.updated_at) - time(a.updated_at) || compare(b.id, a.id),
  title: (a, b) =>
    !titleKey(a) - !titleKey(b) || compare(titleKey(a), titleKey(b)) || compare(a.id, b.id),
};

export const sortNotes = (notes, sort) => notes.toSorted(COMPARE[sort]);

// Turns the days picked in the filter into exact times in this time zone.
// `to` is included, so the range ends when the next day starts.
export function dayRange({ from, to }) {
  const start = (day, offset) => {
    const [year, month, date] = day.split("-").map(Number);
    const value = new Date(year, month - 1, date + offset);
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  };
  return { from: from ? start(from, 0) : "", to: to ? start(to, 1) : "" };
}

// The server refuses longer text. These match Backend/models/Note.js.
const TITLE_MAX = 300;
const CONTENT_MAX = 50_000;

// Says which part is too long, or returns "" when the note fits.
export function lengthProblem({ title, length }) {
  const tooLong = (name, size, max) =>
    `The ${name} is ${(size - max).toLocaleString()} characters over the limit of ${max.toLocaleString()}.`;
  if (title.length > TITLE_MAX) return tooLong("title", title.length, TITLE_MAX);
  if (length > CONTENT_MAX) return tooLong("note", length, CONTENT_MAX);
  return "";
}

export function countText({ text, length }) {
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’_-]*/gu)?.length ?? 0;
  const count = (n, name) => `${n.toLocaleString()} ${name}${n === 1 ? "" : "s"}`;
  return `${count(words, "word")}, ${count(length, "character")}`;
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

export const formatDateTime = (value) =>
  new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// "5 min ago" for today, then a day. `now` is a time in milliseconds.
export function formatAgo(value, now) {
  const date = new Date(value);
  const minutes = Math.floor((now - date) / 60_000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const hours = Math.floor(minutes / 60);
  if (date >= midnight) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date >= yesterday) return "Yesterday";
  const isThisYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(!isThisYear && { year: "numeric" }) });
}

// For the editor: "Saved at 9:42 PM", or "Saved 26 Dec" on another day.
export function formatSaved(value, now = Date.now()) {
  const date = new Date(value);
  if (date.toDateString() === new Date(now).toDateString()) {
    return `Saved at ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  }
  return `Saved ${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

export const toWords = (search) => [...new Set(search.toLowerCase().split(/\s+/).filter(Boolean))];

// Cuts text into parts, marking the ones that match a word.
export function splitMatches(text, words) {
  if (words.length === 0 || !text) return [{ text, isMatch: false }];
  const pattern = words.toSorted((a, b) => b.length - a.length).map((w) => w.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"));
  // Splitting on a group keeps the matches, at the odd places.
  return text
    .split(new RegExp(`(${pattern.join("|")})`, "i"))
    .map((part, i) => ({ text: part, isMatch: i % 2 === 1 }))
    .filter((part) => part.text);
}
