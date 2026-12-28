import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import Attachment from "../models/Attachment.js";
import Folder from "../models/Folder.js";
import Note from "../models/Note.js";
import NoteVersion from "../models/NoteVersion.js";
import { cleanUp } from "../services/attachments.js";
import { deleteAccount } from "../services/users.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
const MINUTE = 60_000;
let api;

before(async () => {
  api = await startTestServer({ limits: { perAddress: 10_000, perUser: 10_000, writesPerUser: 10_000 } });
});
beforeEach(() => api.clear());
after(() => api.stop());

const call = (method, path, token, body) => api.request(method, path, { token, body });
const doc = (text, ...more) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text, marks: [{ type: "bold" }] }] }, ...more] });
const create = async (text, ...more) => (await call("POST", "/api/notes", alice, { title: text, body: doc(text, ...more) })).json;
const edit = async (note, text, extra = {}) =>
  (await call("PUT", `/api/notes/${note.id}`, alice, { title: text, body: doc(text), revision: note.revision, ...extra })).json;
const versions = async (note, token = alice) => (await call("GET", `/api/notes/${note.id}/versions`, token)).json.versions;
const restore = (note, revision, token = alice) =>
  call("POST", `/api/notes/${note.id}/versions/${revision}/restore`, token, { revision: note.revision });
// Pretends the last kept version, or the note itself, is older than it is.
const age = (note, minutes) => {
  const then = new Date(Date.now() - minutes * MINUTE);
  return Note.collection.updateOne({ title: note.title }, { $set: { createdAt: then, versionedAt: then } });
};

describe("note history", () => {
  test("keeps one version per stretch of editing, not one per save", async () => {
    let note = await create("v0");
    note = await edit(note, "v1");
    assert.deepEqual(await versions(note), [], "a note just written needs no history");
    await age(note, 11);
    note = await edit(note, "v2");
    note = await edit(note, "v3");
    note = await edit(note, "v4");
    assert.deepEqual((await versions(note)).map((v) => v.title), ["v1"]);
    await age(note, 11);
    note = await edit(note, "v5");
    const list = await versions(note);
    assert.deepEqual(list.map((v) => [v.revision, v.title, v.preview, v.author_id]), [[4, "v4", "v4", "user_alice"], [1, "v1", "v1", "user_alice"]]);
  });

  test("an old plain-text note keeps its first text", async () => {
    await Note.collection.insertOne({ userId: "user_alice", title: "Old", content: "plain", createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-02"), __v: 0 });
    const [listed] = (await call("GET", "/api/notes", alice)).json.notes;
    const note = await edit(listed, "New");
    const [version] = await versions(note);
    assert.deepEqual([version.title, version.saved_at], ["Old", "2026-01-02T00:00:00.000Z"]);
    const back = (await restore(note, 0)).json;
    assert.deepEqual([back.title, back.content, back.body], ["Old", "plain", null]);
  });

  test("opens and restores a version with its formatting, and that can be undone", async () => {
    let note = await create("first");
    await age(note, 11);
    note = await edit(note, "second");
    const opened = (await call("GET", `/api/notes/${note.id}/versions/0`, alice)).json;
    assert.deepEqual(opened.body, doc("first"));
    const back = (await restore(note, 0)).json;
    assert.deepEqual([back.title, back.body, back.revision], ["first", doc("first"), 2]);
    assert.deepEqual((await versions(note)).map((v) => v.title), ["second", "first"]);
    assert.equal((await restore(back, 1)).json.title, "second");
  });

  test("restoring does not overwrite a change from elsewhere", async () => {
    let note = await create("a");
    await age(note, 11);
    note = await edit(note, "b");
    await edit(note, "from phone");
    const res = await restore(note, 0);
    assert.equal(res.status, 409);
    assert.equal(res.json.note.title, "from phone");
  });

  test("choosing your version in a conflict keeps the other one", async () => {
    const note = await create("a");
    const phone = await edit(note, "phone");
    await edit(phone, "laptop", { keepCurrent: true });
    assert.deepEqual((await versions(note)).map((v) => v.title), ["phone"]);
  });

  test("saves at the same moment keep the text once", async () => {
    const note = await create("a");
    await age(note, 11);
    await Promise.all(["x", "y", "z"].map((text) => edit(note, text)));
    assert.deepEqual((await versions(note)).map((v) => v.title), ["a"]);
  });

  test("the newest 50 versions are kept", async () => {
    let note = await create("n");
    await NoteVersion.insertMany(Array.from({ length: 50 }, (_, i) => ({ noteId: note.id, revision: 1000 + i, authorId: "user_alice", savedAt: new Date() })));
    note = await edit(note, "n1", { keepCurrent: true });
    assert.equal(await NoteVersion.countDocuments(), 50);
    assert.equal((await versions(note)).at(-1).revision, 1000);
  });

  test("history goes with its note", async () => {
    const [a, b, c] = [await create("a"), await create("b"), await create("c")];
    for (const note of [a, b, c]) await edit(note, `${note.title}2`, { keepCurrent: true });
    await call("POST", `/api/notes/${a.id}/trash`, alice);
    assert.equal((await restore({ ...a, revision: 1 }, 0)).status, 400, "not while in the trash");
    await call("DELETE", `/api/notes/${a.id}`, alice);
    await call("POST", `/api/notes/${b.id}/trash`, alice);
    await call("DELETE", "/api/trash", alice);
    assert.deepEqual((await NoteVersion.find()).map((v) => v.title), ["c"]);
    await Note.deleteOne({ _id: c.id }); // As MongoDB does when the time is up.
    await cleanUp();
    assert.equal(await NoteVersion.countDocuments(), 0);
  });

  test("deleting an account removes that person's history and folders only", async () => {
    const write = async (token, name) => {
      const { json: note } = await call("POST", "/api/notes", token, { title: name });
      await call("PUT", `/api/notes/${note.id}`, token, { title: `${name}2`, revision: 0, keepCurrent: true });
      await call("POST", "/api/folders", token, { name });
    };
    await write(alice, "alice");
    await write(bob, "bob");
    await deleteAccount("user_alice");
    assert.deepEqual((await NoteVersion.find()).map((v) => v.title), ["bob"]);
    assert.deepEqual((await Folder.find()).map((f) => f.name), ["bob"]);
  });

  test("a photo stays as long as the history shows it", async () => {
    const PNG = Buffer.from("89504e470d0a1a0a", "hex");
    const { json: file } = await api.request("POST", "/api/attachments", { token: alice, raw: PNG, headers: { "content-type": "application/octet-stream" } });
    let note = await create("with photo", { type: "image", attrs: { id: file.id, alt: "" } });
    note = await edit(note, "without", { keepCurrent: true });
    await cleanUp(Date.now() + 3 * 24 * 60 * MINUTE);
    await cleanUp();
    assert.equal(await Attachment.countDocuments({ unusedSince: null }), 1, "and is not waiting to be deleted");
    assert.equal((await restore(note, 0)).json.cover_id, file.id);
    await call("POST", `/api/notes/${note.id}/trash`, alice);
    await call("DELETE", `/api/notes/${note.id}`, alice);
    assert.equal(await Attachment.countDocuments(), 0);
  });

  test("another person cannot read or restore it", async () => {
    const note = await edit(await create("mine"), "mine2", { keepCurrent: true });
    assert.equal((await call("GET", `/api/notes/${note.id}/versions`, bob)).status, 404);
    assert.equal((await call("GET", `/api/notes/${note.id}/versions/0`, bob)).status, 404);
    assert.equal((await restore(note, 0, bob)).status, 404);
    assert.equal((await call("GET", `/api/notes/${note.id}/versions`)).status, 401);
    for (const revision of ["abc", "-1", "1e3", "99999999999"]) {
      assert.equal((await call("GET", `/api/notes/${note.id}/versions/${revision}`, alice)).status, 400, revision);
    }
    assert.equal((await call("GET", `/api/notes/${note.id}/versions/77`, alice)).status, 404);
  });
});
