// Text that the server does not have yet, kept in this browser. It is there for
// when the page is closed, or crashes, before a save went through. Each draft is
// under its own key, which holds the account and the note, and is removed once
// the note is saved.

const PREFIX = "notes.draft";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const keyOf = (userId, id) => `${PREFIX}.${userId}.${id}`;

// A note that was never created has no ID yet, only the key it will be made with.
export const newNoteId = (clientKey) => `new:${clientKey}`;

// Works on plain http pages too, unlike crypto.randomUUID.
export function newKey() {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

// `draft` is { title, body, revision } or, for a new note,
// { title, body, clientKey, labelIds, folderId }. Returns whether it was kept.
export function keepDraft(userId, id, draft) {
  try {
    localStorage.setItem(keyOf(userId, id), JSON.stringify({ ...draft, keptAt: Date.now() }));
    return true;
  } catch {
    return false; // Storage is full or switched off.
  }
}

export function readDraft(userId, id) {
  try {
    const draft = JSON.parse(localStorage.getItem(keyOf(userId, id)));
    return draft && typeof draft.title === "string" && draft.body?.type === "doc" ? draft : null;
  } catch {
    return null;
  }
}

export function dropDraft(userId, id) {
  try {
    localStorage.removeItem(keyOf(userId, id));
  } catch {
    // Nothing was kept then.
  }
}

// All drafts of one person, newest first. Removes very old ones on the way.
export function listDrafts(userId) {
  const start = keyOf(userId, "");
  let ids;
  try {
    ids = Object.keys(localStorage).filter((key) => key.startsWith(start)).map((key) => key.slice(start.length));
  } catch {
    return [];
  }
  const drafts = [];
  for (const id of ids) {
    const draft = readDraft(userId, id);
    if (draft && Date.now() - draft.keptAt < MAX_AGE_MS) drafts.push({ id, ...draft });
    else dropDraft(userId, id);
  }
  return drafts.sort((a, b) => b.keptAt - a.keptAt);
}

export const forgetDrafts = (userId) => listDrafts(userId).forEach(({ id }) => dropDraft(userId, id));
