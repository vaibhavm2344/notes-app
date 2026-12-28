// Turns any failure into an Error whose message can be shown to the user.
async function request(path, { method = "GET", body } = {}, action) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: "include",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error(`Could not ${action}. Check your connection and try again.`);
  }
  if (res.ok) return res;

  switch (res.status) {
    case 400:
    case 409: {
      const { error, note } = await res.json().catch(() => ({}));
      if (note) {
        throw Object.assign(new Error("This note was changed somewhere else after you opened it."), {
          latest: note,
        });
      }
      throw new Error(error ? `Could not ${action}. ${error}.` : `Could not ${action}. Please try again.`);
    }
    case 401:
      throw new Error("Your session has ended. Sign in again.");
    case 403:
      throw new Error("Your account does not have access. It may be suspended.");
    case 404:
      throw Object.assign(new Error("This no longer exists. It may have been deleted."), {
        isMissing: true,
      });
    case 413:
      throw new Error("This note is too large to save.");
    case 429:
      throw new Error("Too many requests. Wait a minute, then try again.");
    default:
      throw new Error(`Could not ${action}. Please try again.`);
  }
}

const json = async (...args) => (await request(...args)).json();

// Loads every page, because search and sorting run in the browser for now.
export async function getNotes(view) {
  const notes = [];
  let cursor = null;
  do {
    const query = new URLSearchParams({ view, limit: "100", ...(cursor && { cursor }) });
    const page = await json(`/api/notes?${query}`, {}, "load your notes");
    notes.push(...page.notes);
    cursor = page.nextCursor;
  } while (cursor);
  return notes;
}

export const createNote = (note) => json("/api/notes", { method: "POST", body: note }, "save the note");

// Needs the revision that was loaded, so a newer version is never overwritten.
// If there is one, the error carries it as `latest`.
export const updateNote = ({ id, title, content, revision }) =>
  json(`/api/notes/${id}`, { method: "PUT", body: { title, content, revision } }, "save your changes");

// `change` may hold pinned, archived, color and labelIds.
export const organizeNote = (id, change) =>
  json(`/api/notes/${id}`, { method: "PATCH", body: change }, "update the note");

export const trashNote = (id) => json(`/api/notes/${id}/trash`, { method: "POST" }, "delete the note");

export const restoreNote = (id) => json(`/api/notes/${id}/restore`, { method: "POST" }, "restore the note");

export const deleteForever = (id) => request(`/api/notes/${id}`, { method: "DELETE" }, "delete the note");

export const emptyTrash = () => request("/api/trash", { method: "DELETE" }, "empty the trash");

export const getLabels = async () => (await json("/api/labels", {}, "load your labels")).labels;

export const createLabel = (label) => json("/api/labels", { method: "POST", body: label }, "add the label");

export const updateLabel = (id, change) =>
  json(`/api/labels/${id}`, { method: "PATCH", body: change }, "change the label");

export const removeLabel = (id) => request(`/api/labels/${id}`, { method: "DELETE" }, "delete the label");
