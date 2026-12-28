import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import AuditLog from "../models/AuditLog.js";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
const DAY_MS = 24 * 60 * 60 * 1000;
let api;

before(async () => {
  api = await startTestServer({
    trashDays: 7,
    limits: { perAddress: 10_000, perUser: 10_000, writesPerUser: 10_000 },
  });
});
beforeEach(() => api.clear());
after(() => api.stop());

const call = (method, path, token, body) => api.request(method, path, { token, body });
const create = async (token, body = {}) =>
  (await call("POST", "/api/notes", token, { title: "T", content: "c", ...body })).json;
const organize = (token, id, body) => call("PATCH", `/api/notes/${id}`, token, body);
const trash = (token, id) => call("POST", `/api/notes/${id}/trash`, token);
const restore = (token, id) => call("POST", `/api/notes/${id}/restore`, token);
const remove = (token, id) => call("DELETE", `/api/notes/${id}`, token);
const titles = async (token, view) =>
  (await call("GET", `/api/notes?view=${view}`, token)).json.notes.map((n) => n.title);
const makeLabel = async (token, name, color) => (await call("POST", "/api/labels", token, { name, color })).json;
const labels = async (token) => (await call("GET", "/api/labels", token)).json.labels;

describe("pin, archive and color", () => {
  test("changes leave the revision and edited date alone", async () => {
    const note = await create(alice);
    const res = await organize(alice, note.id, { pinned: true, color: "blue" });
    assert.equal(res.status, 200);
    assert.deepEqual([res.json.pinned, res.json.color], [true, "blue"]);
    assert.deepEqual([res.json.revision, res.json.updated_at], [note.revision, note.updated_at]);
    // So someone typing at the same time can still save.
    const body = { title: "Edited", content: "", revision: 0 };
    const saved = await call("PUT", `/api/notes/${note.id}`, alice, body);
    assert.equal(saved.status, 200);
    assert.deepEqual([saved.json.pinned, saved.json.color], [true, "blue"]);
  });

  test("a note is in one view at a time", async () => {
    const note = await create(alice, { title: "A" });
    await create(alice, { title: "B" });
    await organize(alice, note.id, { archived: true });
    assert.deepEqual([await titles(alice, "active"), await titles(alice, "archive")], [["B"], ["A"]]);
    await trash(alice, note.id);
    assert.deepEqual([await titles(alice, "archive"), await titles(alice, "trash")], [[], ["A"]]);
  });

  test("archiving unpins, and pinning brings a note out of the archive", async () => {
    const { id } = await create(alice);
    await organize(alice, id, { pinned: true });
    const archived = (await organize(alice, id, { archived: true })).json;
    assert.deepEqual([archived.archived, archived.pinned], [true, false]);
    const pinned = (await organize(alice, id, { pinned: true })).json;
    assert.deepEqual([pinned.archived, pinned.pinned], [false, true]);
  });

  test("refuses invalid changes", async () => {
    const { id } = await create(alice);
    const bad = [
      {}, { pinned: "yes" }, { archived: 1 }, { pinned: true, archived: true }, { color: "#fff" },
      { color: { $ne: "" } }, { userId: "user_bob" }, { trashedAt: null }, { title: "x" },
    ];
    for (const body of bad) assert.equal((await organize(alice, id, body)).status, 400, JSON.stringify(body));
    for (const view of ["everything", "constructor", ""]) {
      assert.equal((await call("GET", `/api/notes?view=${view}`, alice)).status, 400, view);
    }
  });

  test("notes made before these features work as they are", async () => {
    // Written straight to the database, exactly as Phase 1 stored them.
    const { insertedId } = await Note.collection.insertOne({
      userId: "user_alice", title: "Old", content: "c", createdAt: new Date(), updatedAt: new Date(), __v: 0,
    });
    const [note] = (await call("GET", "/api/notes", alice)).json.notes;
    assert.deepEqual(
      [note.title, note.pinned, note.color, note.label_ids, note.archived, note.trashed_at],
      ["Old", false, "none", [], false, null]
    );
    assert.equal((await organize(alice, insertedId, { pinned: true })).status, 200);
    assert.equal((await trash(alice, insertedId)).status, 200);
    assert.deepEqual(await titles(alice, "trash"), ["Old"]);
  });
});

test("up to 50 notes can be pinned", async () => {
  await Note.insertMany(Array.from({ length: 50 }, () => ({ userId: "user_alice", title: "p", pinned: true })));
  const { id } = await create(alice);
  assert.equal((await organize(alice, id, { pinned: true })).status, 400);
});

describe("trash", () => {
  test("holds a note until its deadline, and restores it as it was", async () => {
    const { id } = await create(alice);
    await organize(alice, id, { archived: true });
    const { json } = await trash(alice, id);
    const days = (new Date(json.purge_at) - new Date(json.trashed_at)) / DAY_MS;
    assert.equal(days, 7);
    const back = (await restore(alice, id)).json;
    assert.deepEqual([back.archived, back.trashed_at, back.purge_at], [true, null, null]);
  });

  test("trashing twice keeps the first deadline", async () => {
    const { id } = await create(alice);
    const first = (await trash(alice, id)).json;
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal((await trash(alice, id)).json.purge_at, first.purge_at);
  });

  test("a note outside the trash cannot be deleted for good", async () => {
    const { id } = await create(alice);
    assert.equal((await remove(alice, id)).status, 400);
    assert.equal(await Note.countDocuments(), 1);
    await trash(alice, id);
    assert.equal((await remove(alice, id)).status, 200);
    assert.equal(await Note.countDocuments(), 0);
  });

  test("a trashed note cannot be edited or organized until restored", async () => {
    const { id } = await create(alice);
    await trash(alice, id);
    const edit = await call("PUT", `/api/notes/${id}`, alice, { title: "x", content: "", revision: 0 });
    assert.equal(edit.status, 400);
    assert.match(edit.json.error, /in the trash/);
    assert.equal((await organize(alice, id, { pinned: true })).status, 400);
  });

  test("emptying the trash removes only your trashed notes", async () => {
    const [a, b] = [await create(alice, { title: "gone" }), await create(bob, { title: "Bob's" })];
    await create(alice, { title: "kept" });
    await trash(alice, a.id);
    await trash(bob, b.id);
    const res = await call("DELETE", "/api/trash", alice);
    assert.deepEqual(res.json, { deleted: 1 });
    assert.deepEqual((await Note.find().sort({ title: 1 })).map((n) => n.title), ["Bob's", "kept"]);
    assert.equal(await AuditLog.countDocuments({ action: "trash.emptied" }), 1);
  });

  test("the automatic clean-up only ever covers trashed notes", async () => {
    const indexes = await Note.collection.indexes();
    const expiring = indexes.filter((index) => index.expireAfterSeconds !== undefined);
    assert.deepEqual(expiring.map((i) => [i.key, i.expireAfterSeconds]), [[{ purgeAt: 1 }, 0]]);
    const { id } = await create(alice);
    assert.equal((await Note.findById(id)).purgeAt, null);
    await trash(alice, id);
    await restore(alice, id);
    assert.equal((await Note.findById(id)).purgeAt, null);
  });
});

describe("labels", () => {
  test("creates, renames, recolors and lists by name", async () => {
    const work = await makeLabel(alice, "  Work   stuff ", "red");
    assert.deepEqual([work.name, work.color], ["Work stuff", "red"]);
    await makeLabel(alice, "home");
    const res = await call("PATCH", `/api/labels/${work.id}`, alice, { name: "Zoo", color: "blue" });
    assert.deepEqual([res.json.name, res.json.color], ["Zoo", "blue"]);
    assert.deepEqual((await labels(alice)).map((l) => l.name), ["home", "Zoo"]);
  });

  test("names are unique per person, ignoring case, even when sent together", async () => {
    const results = await Promise.all(["Work", "work", "WORK "].map((name) => call("POST", "/api/labels", alice, { name })));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
    assert.equal((await call("POST", "/api/labels", bob, { name: "Work" })).status, 200);
    const home = await makeLabel(alice, "Home");
    assert.equal((await call("PATCH", `/api/labels/${home.id}`, alice, { name: "WORK" })).status, 409);
    // Changing only the capitals of its own name is fine.
    assert.equal((await call("PATCH", `/api/labels/${home.id}`, alice, { name: "HOME" })).status, 200);
  });

  test("refuses invalid labels", async () => {
    for (const body of [{}, { name: " " }, { name: "x".repeat(51) }, { name: { $ne: "" } }, { name: "a", color: "mauve" }]) {
      assert.equal((await call("POST", "/api/labels", alice, body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await call("PATCH", "/api/labels/abc", alice, { name: "x" })).status, 400);
  });

  test("allows up to 100 labels", async () => {
    await Label.insertMany(
      Array.from({ length: 100 }, (_, i) => ({ userId: "user_alice", name: `L${i}`, nameKey: `l${i}` }))
    );
    assert.equal((await call("POST", "/api/labels", alice, { name: "one more" })).status, 400);
  });

  test("a note takes several labels, once each, also when created", async () => {
    const [a, b] = [await makeLabel(alice, "A"), await makeLabel(alice, "B")];
    const note = await create(alice, { labelIds: [a.id] });
    assert.deepEqual(note.label_ids, [a.id]);
    const res = await organize(alice, note.id, { labelIds: [a.id, b.id, a.id] });
    assert.deepEqual(res.json.label_ids, [a.id, b.id]);
    assert.deepEqual((await organize(alice, note.id, { labelIds: [] })).json.label_ids, []);
  });

  test("deleting a label takes it off notes and keeps the notes", async () => {
    const [a, b] = [await makeLabel(alice, "A"), await makeLabel(alice, "B")];
    const note = await create(alice, { labelIds: [a.id, b.id] });
    assert.equal((await call("DELETE", `/api/labels/${a.id}`, alice)).status, 200);
    const [after] = (await call("GET", "/api/notes", alice)).json.notes;
    assert.deepEqual([after.label_ids, after.updated_at], [[b.id], note.updated_at]);
    assert.equal((await call("DELETE", `/api/labels/${a.id}`, alice)).status, 404);
  });
});

describe("another person", () => {
  test("cannot organize, trash, restore or delete a note", async () => {
    const { id } = await create(alice);
    const attempts = [
      organize(bob, id, { pinned: true }), organize(bob, id, { archived: true }), trash(bob, id), restore(bob, id), remove(bob, id),
    ];
    for (const res of await Promise.all(attempts)) assert.equal(res.status, 404);
    await trash(alice, id);
    for (const send of [restore, remove]) assert.equal((await send(bob, id)).status, 404);
    assert.deepEqual(await titles(alice, "trash"), ["T"]);
    for (const view of ["active", "archive", "trash"]) assert.deepEqual(await titles(bob, view), []);
  });

  test("cannot see, change, delete or use a label", async () => {
    const label = await makeLabel(alice, "Secret");
    assert.deepEqual(await labels(bob), []);
    assert.equal((await call("PATCH", `/api/labels/${label.id}`, bob, { name: "x" })).status, 404);
    assert.equal((await call("DELETE", `/api/labels/${label.id}`, bob)).status, 404);
    assert.equal((await call("POST", "/api/notes", bob, { title: "x", labelIds: [label.id] })).status, 400);
    const note = await create(bob);
    assert.equal((await organize(bob, note.id, { labelIds: [label.id] })).status, 400);
    assert.deepEqual((await labels(alice)).map((l) => l.name), ["Secret"]);
  });

  test("needs to be signed in for every new route", async () => {
    const id = "507f1f77bcf86cd799439011";
    const routes = [
      ["PATCH", `/api/notes/${id}`], ["POST", `/api/notes/${id}/trash`], ["POST", `/api/notes/${id}/restore`],
      ["DELETE", "/api/trash"], ["GET", "/api/labels"], ["POST", "/api/labels"],
      ["PATCH", `/api/labels/${id}`], ["DELETE", `/api/labels/${id}`],
    ];
    for (const [method, path] of routes) assert.equal((await call(method, path)).status, 401, `${method} ${path}`);
  });
});
