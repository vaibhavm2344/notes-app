import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test, { after, before, beforeEach, describe } from "node:test";
import Attachment from "../models/Attachment.js";
import AttachmentData from "../models/AttachmentData.js";
import AuditLog from "../models/AuditLog.js";
import Folder from "../models/Folder.js";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import NoteVersion from "../models/NoteVersion.js";
import User from "../models/User.js";
import { ORIGIN, signWebhook, startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
const EVIL = "https://evil.example";
let api;

before(async () => {
  api = await startTestServer();
});
beforeEach(() => api.clear());
after(() => api.stop());

const get = (token, headers) => api.request("GET", "/api/notes", { token, headers });
const post = (token, headers, client = api) =>
  client.request("POST", "/api/notes", { token, headers, body: { title: "T", content: "c" } });
const actions = async () => (await AuditLog.find().sort({ createdAt: 1, _id: 1 })).map((e) => e.action);

describe("other websites", () => {
  test("a token issued for another site is refused", async () => {
    assert.equal((await get(tokenFor("user_alice", { azp: EVIL }))).status, 401);
    assert.equal((await get(alice)).status, 200);
  });

  test("writes from another site are refused before sign-in is checked", async () => {
    for (const method of ["POST", "PUT", "DELETE"]) {
      const res = await api.request(method, "/api/notes/507f1f77bcf86cd799439011", {
        token: alice,
        headers: { origin: EVIL },
      });
      assert.equal(res.status, 403, method);
    }
    assert.equal((await post(alice, { origin: "null" })).status, 403);
    assert.equal(await Note.countDocuments(), 0);
  });

  test("writes from the app are accepted", async () => {
    assert.equal((await post(alice, { origin: ORIGIN })).status, 200);
  });

  test("only the app may read responses across sites", async () => {
    assert.equal((await get(alice, { origin: ORIGIN })).headers.get("access-control-allow-origin"), ORIGIN);
    assert.equal((await get(alice, { origin: EVIL })).headers.get("access-control-allow-origin"), null);
  });
});

test("sends security headers, also on errors", async () => {
  for (const { headers } of [await get(alice), await get()]) {
    assert.match(headers.get("content-security-policy"), /default-src 'none'/);
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.match(headers.get("strict-transport-security"), /max-age/);
    assert.equal(headers.get("x-powered-by"), null);
  }
});

describe("rate limits", () => {
  const statuses = async (count, send) => {
    const seen = [];
    for (let i = 0; i < count; i += 1) seen.push((await send(i)).status);
    return seen;
  };

  test("writes are limited per person, and reads still work", async () => {
    const client = await api.listen({ limits: { writesPerUser: 3 } });
    assert.deepEqual(await statuses(4, () => post(alice, {}, client)), [200, 200, 200, 429]);
    assert.equal((await post(bob, {}, client)).status, 200);
    assert.equal((await client.request("GET", "/api/notes", { token: alice })).status, 200);
  });

  test("requests without sign-in are limited by address, and a faked address does not help", async () => {
    const client = await api.listen({ limits: { perAddress: 3 } });
    const send = (i) => client.request("GET", "/api/notes", { headers: { "x-forwarded-for": `10.0.0.${i}` } });
    const seen = await statuses(4, send);
    assert.deepEqual(seen, [401, 401, 401, 429]);
    const blocked = await send(9);
    assert.deepEqual(blocked.json, { error: "Too many requests" });
    assert.ok(blocked.headers.get("retry-after"));
  });
});

describe("accounts", () => {
  test("the first request creates one record, even when several arrive together", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => get(alice)));
    assert.ok(results.every((r) => r.status === 200));
    const users = await User.find();
    assert.deepEqual(users.map((u) => [u.id, u.role, u.status]), [["user_alice", "user", "active"]]);
    assert.deepEqual(await actions(), ["user.created"]);
  });

  test("a suspension applies on the next request, and can be lifted", async () => {
    await post(alice);
    await User.updateOne({ _id: "user_alice" }, { status: "suspended" });
    assert.equal((await get(alice)).status, 403);
    assert.equal((await post(alice)).status, 403);
    await User.updateOne({ _id: "user_alice" }, { status: "active" });
    assert.equal((await get(alice)).json.notes.length, 1);
  });

  test("a super admin still cannot see or change someone's notes", async () => {
    const { json: note } = await post(alice);
    await get(bob);
    await User.updateOne({ _id: "user_bob" }, { role: "super_admin" });
    assert.deepEqual((await get(bob)).json.notes, []);
    const body = { title: "x", content: "", revision: 0 };
    assert.equal((await api.request("PUT", `/api/notes/${note.id}`, { token: bob, body })).status, 404);
    assert.equal((await api.request("DELETE", `/api/notes/${note.id}`, { token: bob })).status, 404);
  });

  test("a role cannot be set through the notes API", async () => {
    const body = { title: "x", content: "", role: "super_admin", status: "active" };
    await api.request("POST", "/api/notes", { token: alice, body });
    assert.equal((await User.findById("user_alice")).role, "user");
  });
});

test("the audit log records deletes and refusals, without note text", async () => {
  const { json: note } = await api.request("POST", "/api/notes", {
    token: alice,
    body: { title: "Private plan", content: "secret words" },
  });
  await api.request("DELETE", `/api/notes/${note.id}`, { token: bob });
  await api.request("POST", `/api/notes/${note.id}/trash`, { token: alice });
  await api.request("DELETE", `/api/notes/${note.id}`, { token: alice });
  const log = await AuditLog.find({ targetId: note.id }).sort({ createdAt: 1, _id: 1 });
  assert.deepEqual(
    log.map((e) => [e.actorId, e.action]),
    [["user_bob", "note:delete.denied"], ["user_alice", "note.deleted"]]
  );
  assert.doesNotMatch(JSON.stringify(log), /Private plan|secret words/);
});

describe("account deletion webhook", () => {
  const deleted = (id) => ({ type: "user.deleted", object: "event", data: { id, object: "user", deleted: true } });
  const send = (signed, client = api) => client.request("POST", "/api/webhooks/clerk", signed);

  beforeEach(async () => {
    await post(alice);
    await post(bob);
    for (const token of [alice, bob]) {
      await api.request("POST", "/api/labels", { token, body: { name: "Work" } });
      await api.request("POST", "/api/folders", { token, body: { name: "Home" } });
      const [note] = (await get(token)).json.notes;
      const body = { title: "T2", content: "", revision: 0, keepCurrent: true };
      await api.request("PUT", `/api/notes/${note.id}`, { token, body });
      await api.request("POST", "/api/attachments", { token, raw: "hello", headers: { "content-type": "application/octet-stream" } });
    }
  });

  test("removes that person's notes only, and an old session cannot come back", async () => {
    assert.equal((await send(signWebhook(deleted("user_alice")))).status, 204);
    assert.deepEqual((await Note.find()).map((n) => n.userId), ["user_bob"]);
    assert.deepEqual((await Label.find()).map((l) => l.userId), ["user_bob"]);
    assert.deepEqual((await Folder.find()).map((f) => f.userId), ["user_bob"]);
    assert.deepEqual((await NoteVersion.find()).map((v) => v.authorId), ["user_bob"]);
    assert.deepEqual((await Attachment.find()).map((f) => f.userId), ["user_bob"]);
    assert.equal(await AttachmentData.countDocuments(), 1);
    assert.equal((await get(alice)).status, 401);
    assert.equal((await post(alice)).status, 401);
    assert.equal((await User.findById("user_alice")).status, "deleted");
  });

  test("a repeated delivery is harmless", async () => {
    for (let i = 0; i < 2; i += 1) assert.equal((await send(signWebhook(deleted("user_alice")))).status, 204);
    assert.equal(await Note.countDocuments(), 1);
  });

  test("forged, altered, old and unsigned messages change nothing", async () => {
    const good = signWebhook(deleted("user_bob"));
    const attempts = [
      signWebhook(deleted("user_alice"), { key: randomBytes(24) }),
      { ...good, raw: good.raw.replace("user_bob", "user_alice") },
      signWebhook(deleted("user_alice"), { ageSeconds: 3600 }),
      { raw: JSON.stringify(deleted("user_alice")) },
    ];
    for (const attempt of attempts) assert.equal((await send(attempt)).status, 400);
    assert.equal(await Note.countDocuments(), 2);
  });

  test("other events are accepted and ignored", async () => {
    const event = { type: "user.updated", object: "event", data: { id: "user_alice" } };
    assert.equal((await send(signWebhook(event))).status, 204);
    assert.equal(await Note.countDocuments(), 2);
  });

  test("the route is off when no secret is set", async () => {
    const client = await api.listen({ webhookSecret: "" });
    assert.equal((await send(signWebhook(deleted("user_alice")), client)).status, 401);
    assert.equal(await Note.countDocuments(), 2);
  });
});
