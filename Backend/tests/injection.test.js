import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import Folder from "../models/Folder.js";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import User from "../models/User.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
let api;
let note;

before(async () => {
  api = await startTestServer({ limits: { perAddress: 100_000, perUser: 100_000, writesPerUser: 100_000 } });
});
beforeEach(async () => {
  await api.clear();
  await Note.create({ userId: "user_bob", title: "Bob's", content: "bob" });
  note = (await call("POST", "/api/notes", { title: "Mine", content: "mine" })).json;
});
after(() => api.stop());

const call = (method, path, body) => api.request(method, path, { token: alice, body });

// Things that mean something to MongoDB, in place of text or an ID.
const OPERATORS = [{ $ne: null }, { $gt: "" }, { $regex: ".*" }, { $where: "sleep(1000)" }, { $in: [null] }, ["a"], [{ $ne: 1 }]];

describe("database operators are never run", () => {
  test("in the fields of a request", async () => {
    for (const bad of OPERATORS) {
      const attempts = [
        ["POST", "/api/notes", { title: bad }],
        ["POST", "/api/notes", { title: "x", content: bad }],
        ["POST", "/api/notes", { title: "x", body: bad }],
        ["POST", "/api/notes", { title: "x", folderId: bad }],
        ["POST", "/api/notes", { title: "x", clientKey: bad }],
        ["POST", "/api/notes", { title: "x", labelIds: [bad] }],
        ["PUT", `/api/notes/${note.id}`, { title: "x", revision: bad }],
        ["PUT", `/api/notes/${note.id}`, { title: bad, revision: 0 }],
        ["PATCH", `/api/notes/${note.id}`, { pinned: bad }],
        ["PATCH", `/api/notes/${note.id}`, { archived: bad }],
        ["PATCH", `/api/notes/${note.id}`, { color: bad }],
        ["PATCH", `/api/notes/${note.id}`, { folderId: bad }],
        ["POST", `/api/notes/${note.id}/versions/0/restore`, { revision: bad }],
        ["POST", "/api/labels", { name: bad }],
        ["POST", "/api/labels", { name: "x", color: bad }],
        ["POST", "/api/folders", { name: bad }],
        ["POST", "/api/folders", { name: "x", parentId: bad }],
      ];
      for (const [method, path, body] of attempts) {
        const { status } = await call(method, path, body);
        assert.ok(status === 400 || status === 404, `${method} ${path} ${JSON.stringify(body)}: ${status}`);
      }
    }
    assert.equal(await Note.countDocuments(), 2);
    assert.equal(await Label.countDocuments(), 0);
    assert.equal(await Folder.countDocuments(), 0);
  });

  test("in the address", async () => {
    for (const query of [
      "q[$ne]=x", "q[$regex]=.*", "label[$ne]=x", "folder[$gt]=", "view[$ne]=trash", "sort[$gt]=", "cursor[$ne]=x", "from[$gt]=", "has[$ne]=x",
      "pinned[$ne]=x", "by[$ne]=x", "userId=user_bob", "userId[$ne]=x", "$where=1",
    ]) {
      const { status, text } = await call("GET", `/api/notes?${query}`);
      assert.ok(status === 200 || status === 400, `${query}: ${status}`);
      assert.doesNotMatch(text, /bob/i, query);
    }
    for (const id of ["[object Object]", "$ne", "..%2Flabels", "%00", "1".repeat(500)]) {
      const { status } = await call("GET", `/api/notes/${encodeURIComponent(id)}`);
      assert.ok(status === 400 || status === 404, `${id}: ${status}`);
    }
  });

  test("a search for such text finds that text only", async () => {
    await call("POST", "/api/notes", { title: "Money", content: "costs $5 {$ne: null}" });
    assert.deepEqual((await call("GET", `/api/notes?q=${encodeURIComponent("{$ne:")}`)).json.notes.map((n) => n.title), ["Money"]);
    assert.deepEqual((await call("GET", `/api/notes?q=${encodeURIComponent(".*")}`)).json.notes, []);
  });
});

test("fields that are not the person's to set are ignored", async () => {
  const extra = {
    userId: "user_bob", _id: "a".repeat(24), id: "a".repeat(24), __v: 99, role: "super_admin", status: "active", editedBy: "user_bob",
    createdAt: "2000-01-01", updatedAt: "2000-01-01", purgeAt: "2000-01-01", trashedAt: "2000-01-01", attachmentIds: ["a".repeat(24)],
    coverId: "a".repeat(24), versionedAt: "2000-01-01", checklist: { done: 9, total: 9 },
  };
  const { json: made } = await call("POST", "/api/notes", { title: "x", ...extra });
  await call("PUT", `/api/notes/${made.id}`, { title: "y", revision: 0, ...extra });
  await call("PATCH", `/api/notes/${made.id}`, { pinned: true, ...extra });
  const stored = await Note.findById(made.id).lean();
  assert.notEqual(made.id, extra.id);
  assert.deepEqual(
    [stored.userId, stored.title, stored.__v, stored.pinned, stored.purgeAt, stored.trashedAt, stored.attachmentIds, stored.coverId, stored.editedBy, stored.checklist],
    ["user_alice", "y", 1, true, null, null, [], null, "user_alice", { done: 0, total: 0 }]
  );
  assert.ok(stored.createdAt.getFullYear() > 2025 && stored.updatedAt.getFullYear() > 2025);

  const { json: label } = await call("POST", "/api/labels", { name: "l", ...extra });
  const { json: folder } = await call("POST", "/api/folders", { name: "f", ...extra });
  assert.equal((await Label.findById(label.id).lean()).userId, "user_alice");
  assert.equal((await Folder.findById(folder.id).lean()).userId, "user_alice");
  assert.equal((await User.findById("user_alice").lean()).role, "user");
});

test("text with scripts comes back as the same text, marked as data", async () => {
  const script = `<script>alert(1)</script><img src=x onerror=alert(1)>`;
  const { json, headers } = await call("POST", "/api/notes", { title: script, content: script });
  assert.deepEqual([json.title, json.content], [script, script]);
  assert.match(headers.get("content-type"), /^application\/json/);
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.match(headers.get("content-security-policy"), /default-src 'none'/);
});

test("broken and oversized requests get a plain error", async () => {
  const raw = async (body) => api.request("POST", "/api/notes", { token: alice, raw: body });
  const broken = await raw("{oops");
  assert.equal(broken.status, 400);
  assert.doesNotMatch(broken.text, /at .*\.js|SyntaxError|node_modules/);
  assert.equal((await raw(JSON.stringify({ title: "x", content: "x".repeat(3_000_000) }))).status, 413);
  const polluted = await raw('{"title":"x","__proto__":{"role":"super_admin"},"constructor":{"prototype":{"role":"super_admin"}}}');
  assert.equal(polluted.status, 200);
  assert.equal({}.role, undefined);
});
