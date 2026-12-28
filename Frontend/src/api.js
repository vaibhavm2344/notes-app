// Turns any failure into an Error whose message can be shown to the user.
const TIMEOUT_MS = 20_000;

// Ends every request the moment the device goes offline. Without this, one that
// is on its way would wait for its whole time limit.
let connection = new AbortController();
window.addEventListener("offline", () => {
  connection.abort();
  connection = new AbortController();
});

// Marks failures that may pass by themselves, so autosave can try again.
const temporary = (message) => Object.assign(new Error(message), { isTemporary: true });

async function request(path, { method = "GET", body, file, timeout = TIMEOUT_MS } = {}, action) {
  const offline = () => Object.assign(temporary(`Could not ${action}. Check your connection and try again.`), { isOffline: true });
  if (!navigator.onLine) throw offline();
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: "include",
      signal: AbortSignal.any([connection.signal, AbortSignal.timeout(timeout)]),
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      ...(file && {
        headers: { "Content-Type": "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) },
        body: file.data,
      }),
    });
  } catch {
    throw offline();
  }
  if (res.ok) return res;

  switch (res.status) {
    case 400:
    case 409: {
      const { error, note } = await res.json().catch(() => ({}));
      if (note) {
        throw Object.assign(new Error("This note was changed somewhere else after you opened it."), {
          latest: note,
          isFinal: true,
        });
      }
      throw new Error(error ? `Could not ${action}. ${error}.` : `Could not ${action}. Please try again.`);
    }
    case 401:
      throw temporary("Your session has ended. Sign in again."); // Then it works again.
    case 403:
      throw new Error("Your account does not have access. It may be suspended.");
    case 404:
      throw Object.assign(new Error("This no longer exists. It may have been deleted."), {
        isMissing: true,
        isFinal: true,
      });
    case 413:
      throw new Error(file ? "This file is larger than 10 MB." : "This note is too large to save.");
    case 429:
      throw temporary("Too many requests. Wait a minute, then try again.");
    default:
      throw temporary(`Could not ${action}. Please try again.`);
  }
}

const json = async (...args) => (await request(...args)).json();

// See docs/API_DOCUMENTATION.md for what `query` may hold. Empty values are left
// out. Cards get a preview; `getNote` loads the full text.
export function getNotes(query) {
  const filled = Object.entries(query).filter(([, value]) => value);
  return json(`/api/notes?${new URLSearchParams(filled)}`, {}, "load your notes");
}

export const getNote = (id) => json(`/api/notes/${id}`, {}, "open the note");

// `clientKey` lets a repeated request find the note the first one made.
export const createNote = (note) => json("/api/notes", { method: "POST", body: note }, "save the note");

// Needs the revision that was loaded, so a newer version is never overwritten.
// If there is one, the error carries it as `latest`.
// `keepCurrent` puts the text being replaced into the note's history.
export const updateNote = ({ id, title, body, revision, keepCurrent }) =>
  json(`/api/notes/${id}`, { method: "PUT", body: { title, body, revision, keepCurrent } }, "save your changes");

export const getVersions = async (id) =>
  (await json(`/api/notes/${id}/versions`, {}, "load the earlier versions")).versions;

export const getVersion = (id, revision) => json(`/api/notes/${id}/versions/${revision}`, {}, "open this version");

// `current` is the revision being replaced.
export const restoreVersion = (id, revision, current) =>
  json(`/api/notes/${id}/versions/${revision}/restore`, { method: "POST", body: { revision: current } }, "restore this version");

// `change` may hold pinned, archived, color, labelIds and folderId.
export const organizeNote = (id, change) =>
  json(`/api/notes/${id}`, { method: "PATCH", body: change }, "update the note");

export const trashNote = (id) => json(`/api/notes/${id}/trash`, { method: "POST" }, "delete the note");

export const restoreNote = (id) => json(`/api/notes/${id}/restore`, { method: "POST" }, "restore the note");

export const deleteForever = (id) => request(`/api/notes/${id}`, { method: "DELETE" }, "delete the note");

export const emptyTrash = () => request("/api/trash", { method: "DELETE" }, "empty the trash");

export const getCounts = () => json("/api/counts", {}, "count your notes");

export const getLabels = async () => (await json("/api/labels", {}, "load your labels")).labels;

export const createLabel = (label) => json("/api/labels", { method: "POST", body: label }, "add the label");

export const updateLabel = (id, change) =>
  json(`/api/labels/${id}`, { method: "PATCH", body: change }, "change the label");

export const removeLabel = (id) => request(`/api/labels/${id}`, { method: "DELETE" }, "delete the label");

export const getFolders = async () => (await json("/api/folders", {}, "load your folders")).folders;

export const createFolder = (folder) => json("/api/folders", { method: "POST", body: folder }, "add the folder");

export const updateFolder = (id, change) =>
  json(`/api/folders/${id}`, { method: "PATCH", body: change }, "change the folder");

export const removeFolder = (id) => json(`/api/folders/${id}`, { method: "DELETE" }, "delete the folder");

export const uploadFile = (file) =>
  json("/api/attachments", { method: "POST", file, timeout: 120_000 }, "add the file");

export const fileUrl = (id) => `/api/attachments/${id}`;
export const downloadUrl = (id) => `/api/attachments/${id}?download`;
