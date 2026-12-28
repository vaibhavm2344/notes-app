import { vi } from "vitest";
import { measure } from "../editor/content";

const VIEW = (n) => (n.trashed_at ? "trash" : n.archived ? "archive" : "active");

export const makeNote = (id, title, content = "", extra = {}) => ({
  id, title, content, body: null, preview_body: null, cover_id: null, file_count: 0, file_name: null, checklist: null, preview: content, created_at: "2026-01-02T00:00:00Z", updated_at: "2026-01-02T00:00:00Z", revision: 0,
  pinned: false, color: "none", label_ids: [], folder_id: null, archived: false, trashed_at: null, purge_at: null, ...extra,
});

// Stands in for the API and answers like it does. `failNext` makes the next
// matching request fail, with a status code, a body, "offline", or "lost answer"
// (the change is made, but the reply never arrives). "hang" gives no answer at
// all until the request is given up.
export function startFakeServer({ notes = [], labels = [], folders = [], versions = [], pageSize = 100 } = {}) {
  const db = { notes: structuredClone(notes), labels: structuredClone(labels), folders: structuredClone(folders), versions };
  const calls = [];
  const failures = [];
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

  function handle(method, url, body) {
    const [, , resource, id, action] = url.pathname.split("/");
    if (resource === "counts") {
      const active = db.notes.filter((n) => VIEW(n) === "active");
      const tally = (ids) => ids.reduce((sum, key) => ({ ...sum, [key]: (sum[key] ?? 0) + 1 }), {});
      return reply({
        active: active.length,
        pinned: active.filter((n) => n.pinned).length,
        folders: tally(active.map((n) => n.folder_id).filter(Boolean)),
        labels: tally(active.flatMap((n) => n.label_ids)),
      });
    }
    if (resource === "labels") {
      const label = db.labels.find((l) => l.id === id);
      if (method === "GET") return reply({ labels: db.labels });
      if (method === "POST") {
        if (db.labels.some((l) => l.name === body.name)) return reply({ error: "You already have a label with this name" }, 409);
        db.labels.push({ color: "none", ...body, id: `label-${db.labels.length + 1}` });
        return reply(db.labels.at(-1));
      }
      if (method === "PATCH") return reply(Object.assign(label, body));
      db.labels = db.labels.filter((l) => l !== label);
      return reply("OK");
    }
    if (resource === "folders") {
      const folder = db.folders.find((f) => f.id === id);
      if (method === "GET") return reply({ folders: db.folders });
      if (method === "POST") {
        db.folders.push({ id: `folder-${db.folders.length + 1}`, name: body.name, parent_id: body.parentId });
        return reply(db.folders.at(-1));
      }
      if (method === "PATCH") return reply(Object.assign(folder, body.name && { name: body.name }, "parentId" in body && { parent_id: body.parentId }));
      db.folders = db.folders.filter((f) => f !== folder);
      for (const n of db.notes) if (n.folder_id === id) n.folder_id = folder.parent_id;
      return reply({ moved_to: folder.parent_id });
    }
    if (action === "versions") {
      const version = db.versions.find((v) => String(v.revision) === url.pathname.split("/")[5]);
      if (method === "POST") {
        const note = db.notes.find((n) => n.id === id);
        return reply(Object.assign(note, { title: version.title, content: version.content, body: version.body, revision: note.revision + 1 }));
      }
      return reply(version ?? { versions: db.versions });
    }
    if (resource === "trash") {
      db.notes = db.notes.filter((n) => !n.trashed_at);
      return reply({ deleted: 1 });
    }

    const note = db.notes.find((n) => n.id === id);
    if (method === "GET" && id) return note ? reply(note) : reply({ error: "Not found" }, 404);
    if (method === "GET") {
      const ask = Object.fromEntries(url.searchParams);
      const words = (ask.q ?? "").toLowerCase().split(/\s+/);
      const all = db.notes.filter(
        (n) =>
          (ask.view === "all" ? VIEW(n) !== "trash" : VIEW(n) === ask.view) &&
          (!ask.label || ask.label.split(",").every((l) => n.label_ids.includes(l))) &&
          (!ask.pinned || n.pinned) &&
          (!ask.has?.includes("checklist") || n.checklist) &&
          (!ask.has?.includes("code") || JSON.stringify(n.body)?.includes("codeBlock")) &&
          (!ask.folder || n.folder_id === ask.folder) &&
          (!ask.from || n[ask.by === "edited" ? "updated_at" : "created_at"] >= ask.from) &&
          (!ask.to || n[ask.by === "edited" ? "updated_at" : "created_at"] < ask.to) &&
          words.every((w) => `${n.title} ${n.content}`.toLowerCase().includes(w))
      );
      const start = Number(ask.cursor ?? 0);
      const end = start + pageSize;
      return reply({
        notes: all.slice(start, end),
        nextCursor: end < all.length ? String(end) : null,
        total: start === 0 ? all.length : null,
      });
    }
    if (method === "POST" && !id) {
      const { labelIds: label_ids, folderId: folder_id, clientKey, ...text } = body;
      const known = db.notes.find((n) => n.clientKey === clientKey);
      if (known) return reply({ ...known, repeated: true });
      const content = measure(text.body).text;
      db.notes.push({ ...makeNote(`new-${db.notes.length}`), ...text, content, preview: content, preview_body: text.body, label_ids, folder_id, clientKey });
      return reply(db.notes.at(-1));
    }
    if (!note) return reply({ error: "Not found" }, 404);
    if (action === "trash") {
      return reply(Object.assign(note, { trashed_at: "2026-01-03T00:00:00Z", purge_at: new Date(Date.now() + 9.5 * 864e5) }));
    }
    if (action === "restore") return reply(Object.assign(note, { trashed_at: null, purge_at: null }));
    if (method === "PATCH") {
      const { labelIds, folderId, ...rest } = body;
      return reply(Object.assign(note, rest, labelIds && { label_ids: labelIds }, folderId !== undefined && { folder_id: folderId }, rest.archived && { pinned: false }));
    }
    if (method === "PUT") {
      if (body.revision !== note.revision) return reply({ error: "Note has changed", note }, 409);
      const content = measure(body.body).text;
      return reply(Object.assign(note, body, { content, preview: content, preview_body: body.body, revision: note.revision + 1, updated_at: "2026-02-03T12:00:00Z" }));
    }
    db.notes = db.notes.filter((n) => n !== note);
    return reply("OK");
  }

  vi.stubGlobal("fetch", async (path, { method = "GET", body, signal } = {}) => {
    const sent = body && JSON.parse(body);
    calls.push({ method, path, body: sent });
    const index = failures.findIndex((f) => f.method === method && path.startsWith(f.path));
    if (index >= 0) {
      const [{ result }] = failures.splice(index, 1);
      if (result === "hang") {
        return new Promise((resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
      }
      if (result === "lost answer") handle(method, new URL(path, "http://test"), sent);
      if (result === "offline" || result === "lost answer") throw new TypeError("Failed to fetch");
      return typeof result === "number" ? new Response("stack trace", { status: result }) : reply(result.body, result.status);
    }
    return handle(method, new URL(path, "http://test"), sent);
  });

  return {
    db,
    calls,
    writes: () => calls.filter((c) => c.method !== "GET"),
    failNext: (method, path, result) => failures.push({ method, path, result }),
  };
}
