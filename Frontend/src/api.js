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
  if (res.status === 413) throw new Error("This note is too large to save.");
  throw new Error(`Could not ${action}. Please try again.`);
}

export async function getNotes() {
  const res = await request("/api/notes", {}, "load your notes");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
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

export async function removeNote(id) {
  await request(`/api/notes/${id}`, { method: "DELETE" }, "delete the note");
}
