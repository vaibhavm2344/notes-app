// Turns any failure into an Error whose message can be shown to the user.
async function request(path, options, action) {
  let res;
  try {
    res = await fetch(path, { credentials: "include", ...options });
  } catch {
    throw new Error(`Could not ${action}. Check your connection and try again.`);
  }
  if (res.ok) return res;
  if (res.status === 401) throw new Error("Your session has ended. Sign in again.");
  if (res.status === 403) throw new Error("Your account does not have access. It may be suspended.");
  if (res.status === 429) throw new Error("Too many requests. Wait a minute, then try again.");
  if (res.status === 413) throw new Error("This note is too large to save.");
  if (res.status === 409) {
    const { note } = await res.json();
    throw Object.assign(new Error("This note was changed somewhere else after you opened it."), {
      latest: note,
    });
  }
  if (res.status === 404) {
    throw Object.assign(new Error("This note no longer exists. It may have been deleted."), {
      isMissing: true,
    });
  }
  throw new Error(`Could not ${action}. Please try again.`);
}

// Loads every page, because search and sorting run in the browser for now.
export async function getNotes() {
  const notes = [];
  let cursor = null;
  do {
    const query = new URLSearchParams({ limit: "100", ...(cursor && { cursor }) });
    const res = await request(`/api/notes?${query}`, {}, "load your notes");
    const page = await res.json();
    notes.push(...page.notes);
    cursor = page.nextCursor;
  } while (cursor);
  return notes;
}

export async function createNote(note) {
  const res = await request(
    "/api/notes",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(note),
    },
    "save the note"
  );
  return res.json();
}

// Needs the revision that was loaded, so a newer version is never overwritten.
// If there is one, the error carries it as `latest`.
export async function updateNote({ id, title, content, revision }) {
  const res = await request(
    `/api/notes/${id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, revision }),
    },
    "save your changes"
  );
  return res.json();
}

export async function removeNote(id) {
  try {
    await request(`/api/notes/${id}`, { method: "DELETE" }, "delete the note");
  } catch (err) {
    if (!err.isMissing) throw err; // Already gone, which is what was asked for.
  }
}
