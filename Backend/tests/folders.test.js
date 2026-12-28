import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import Folder from "../models/Folder.js";
import Note from "../models/Note.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
const NOBODY = "507f1f77bcf86cd799439011";
let api;

before(async () => {
  api = await startTestServer({ limits: { perAddress: 10_000, perUser: 10_000, writesPerUser: 10_000 } });
});
beforeEach(() => api.clear());
after(() => api.stop());

const call = (method, path, token, body) => api.request(method, path, { token, body });
const make = (token, name, parentId) => call("POST", "/api/folders", token, { name, parentId });
const folder = async (name, parentId) => (await make(alice, name, parentId)).json.id;
const change = (token, id, body) => call("PATCH", `/api/folders/${id}`, token, body);
const note = async (token, title, folderId = null) => (await call("POST", "/api/notes", token, { title, folderId })).json;
const titles = async (token, query) =>
  (await call("GET", `/api/notes?sort=title&${query}`, token)).json.notes.map((n) => n.title);
async function chain(length) {
  const ids = [];
  for (let i = 0; i < length; i += 1) ids.push(await folder(`L${i + 1}`, ids.at(-1)));
  return ids;
}

describe("folders", () => {
  test("nest, rename and move", async () => {
    const college = await folder(" College  work ");
    const maths = await folder("Maths", college);
    assert.equal((await change(alice, maths, { name: "Algebra", parentId: null })).status, 200);
    const { folders } = (await call("GET", "/api/folders", alice)).json;
    assert.deepEqual(folders.map((f) => [f.name, f.parent_id]), [["Algebra", null], ["College work", null]]);
  });

  test("a name is unique within its place only", async () => {
    const [a, b] = [await folder("A"), await folder("B")];
    await folder("Bills", a);
    assert.equal((await make(alice, "BILLS", a)).status, 409);
    const other = (await make(alice, "bills", b)).json.id;
    assert.equal((await change(alice, other, { parentId: a })).status, 409);
    assert.equal((await make(bob, "A")).status, 200);
    const results = await Promise.all(["X", "x", "X"].map((name) => make(alice, name)));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
  });

  test("a folder cannot go inside itself or anything in it", async () => {
    const [one, two, three] = await chain(3);
    for (const target of [one, two, three]) {
      const res = await change(alice, one, { parentId: target });
      assert.equal(res.status, 400);
      assert.match(res.json.error, /inside itself/);
    }
    assert.equal((await change(alice, three, { parentId: one })).status, 200);
  });

  test("moves at the same moment never leave a loop", async () => {
    for (let round = 0; round < 15; round += 1) {
      await Folder.deleteMany({});
      const [a, b, c] = [await folder("a"), await folder("b"), await folder("c")];
      const moves = [[a, b], [b, c], [c, a]].map(([id, parentId]) => change(alice, id, { parentId }));
      const statuses = (await Promise.all(moves)).map((r) => r.status);
      assert.ok(statuses.every((s) => [200, 400, 409].includes(s)), statuses.join());
      const parents = new Map((await Folder.find()).map((f) => [f.id, f.parentId?.toString()]));
      for (const id of [a, b, c]) {
        let steps = 0;
        for (let at = id; at; at = parents.get(at)) assert.ok((steps += 1) <= 3, "loop");
      }
    }
  });

  test("go five levels deep, counting what is inside a moved folder", async () => {
    const ids = await chain(5);
    assert.equal((await make(alice, "L6", ids[4])).status, 400);
    const top = await folder("top");
    assert.equal((await change(alice, ids[0], { parentId: top })).status, 400);
    assert.equal((await change(alice, ids[1], { parentId: top })).status, 200);
  });

  test("refuses invalid input", async () => {
    const id = await folder("A");
    for (const body of [{}, { name: " " }, { name: 5 }, { name: "x".repeat(51) }, { name: "x", parentId: "abc" }, { name: "x", parentId: NOBODY }, { name: "x", parentId: { $ne: null } }]) {
      assert.equal((await call("POST", "/api/folders", alice, body)).status, 400, JSON.stringify(body));
    }
    for (const body of [{}, { parentId: "" }, { name: "" }]) assert.equal((await change(alice, id, body)).status, 400);
    assert.equal((await call("GET", "/api/notes?folder=abc", alice)).status, 400);
  });
});

describe("notes in folders", () => {
  test("a folder shows its notes and those in folders inside it", async () => {
    const [outer, inner] = await chain(2);
    await note(alice, "in outer", outer);
    await note(alice, "in inner", inner);
    const loose = await note(alice, "loose");
    assert.deepEqual(await titles(alice, `folder=${outer}`), ["in inner", "in outer"]);
    assert.deepEqual(await titles(alice, `folder=${inner}`), ["in inner"]);
    assert.equal((await titles(alice, "")).length, 3);
    const moved = await call("PATCH", `/api/notes/${loose.id}`, alice, { folderId: inner });
    assert.deepEqual([moved.json.folder_id, moved.json.revision, moved.json.updated_at], [inner, 0, loose.updated_at]);
    assert.equal((await call("PATCH", `/api/notes/${loose.id}`, alice, { folderId: null })).json.folder_id, null);
    assert.deepEqual(await titles(alice, `folder=${NOBODY}`), []);
  });

  test("deleting a folder keeps every note, one level up", async () => {
    const [one, two, three] = await chain(3);
    const a = await note(alice, "a", two);
    await note(alice, "b", three);
    await call("POST", `/api/notes/${a.id}/trash`, alice);
    assert.deepEqual((await call("DELETE", `/api/folders/${two}`, alice)).json, { moved_to: one });
    assert.deepEqual((await Folder.find()).map((f) => f.id), [one]);
    assert.deepEqual((await Note.find()).map((n) => n.folderId.toString()), [one, one]);
    await call("DELETE", `/api/folders/${one}`, alice);
    assert.deepEqual((await Note.find()).map((n) => n.folderId), [null, null]);
  });
});

test("another person cannot see, use, change or delete a folder", async () => {
  const id = await folder("Private");
  const mine = await note(alice, "secret", id);
  const theirs = await note(bob, "bob");
  assert.deepEqual((await call("GET", "/api/folders", bob)).json.folders, []);
  assert.deepEqual(await titles(bob, `folder=${id}`), []);
  assert.equal((await change(bob, id, { name: "x" })).status, 404);
  assert.equal((await call("DELETE", `/api/folders/${id}`, bob)).status, 404);
  assert.equal((await make(bob, "x", id)).status, 400);
  assert.equal((await call("POST", "/api/notes", bob, { title: "x", folderId: id })).status, 400);
  assert.equal((await call("PATCH", `/api/notes/${theirs.id}`, bob, { folderId: id })).status, 400);
  assert.equal((await Note.findById(mine.id)).folderId.toString(), id);
  for (const [method, path] of [["GET", ""], ["POST", ""], ["PATCH", `/${id}`], ["DELETE", `/${id}`]]) {
    assert.equal((await call(method, `/api/folders${path}`)).status, 401);
  }
});
