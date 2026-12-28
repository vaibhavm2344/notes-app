import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import mongoose from "mongoose";
import Note from "../models/Note.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
let api;

before(async () => {
  api = await startTestServer();
});
beforeEach(() => api.clear());
after(() => api.stop());

const create = (token, body) => api.request("POST", "/api/notes", { token, body });
const update = (token, id, body) => api.request("PUT", `/api/notes/${id}`, { token, body });
const list = async (token) => (await api.request("GET", "/api/notes", { token })).json;

describe("authentication", () => {
  const routes = [
    ["GET", "/api/notes"],
    ["POST", "/api/notes"],
    ["PUT", "/api/notes/507f1f77bcf86cd799439011"],
    ["DELETE", "/api/notes/507f1f77bcf86cd799439011"],
  ];
  const badTokens = {
    "no token": undefined,
    "expired token": tokenFor("user_alice", { exp: Math.floor(Date.now() / 1000) - 300 }),
    "non-session token": tokenFor("user_alice", {}, "cl_B7d4PD222AAA"),
    "tampered token": `${alice.slice(0, -12)}AAAAAAAAAAAA`,
  };
  for (const [name, token] of Object.entries(badTokens)) {
    for (const [method, path] of routes) {
      test(`${method} with ${name} returns 401`, async () => {
        const res = await api.request(method, path, { token });
        assert.equal(res.status, 401);
        assert.deepEqual(res.json, { error: "Unauthorized" });
      });
    }
  }
});

describe("notes", () => {
  test("creates, lists newest first, and deletes", async () => {
    const first = await create(alice, { title: "One", content: "a" });
    assert.equal(first.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await create(alice, { title: "Two", content: "b" });
    assert.deepEqual((await list(alice)).map((n) => n.title), ["Two", "One"]);

    const res = await api.request("DELETE", `/api/notes/${first.json.id}`, { token: alice });
    assert.equal(res.status, 200);
    assert.deepEqual((await list(alice)).map((n) => n.title), ["Two"]);
  });

  test("saves a note with only a title or only content", async () => {
    assert.equal((await create(alice, { title: "Only title", content: "" })).status, 200);
    assert.equal((await create(alice, { title: "", content: "Only content" })).status, 200);
    assert.equal((await list(alice)).length, 2);
  });

  test("rejects empty and blank notes", async () => {
    for (const body of [{ title: "", content: "" }, { title: "  ", content: "\n" }, {}]) {
      assert.equal((await create(alice, body)).status, 400);
    }
    assert.equal((await list(alice)).length, 0);
  });
});

describe("editing", () => {
  test("saves new text and raises the revision", async () => {
    const { json: note } = await create(alice, { title: "Old", content: "a" });
    assert.equal(note.revision, 0);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const res = await update(alice, note.id, { title: "New", content: "b", revision: 0 });
    assert.equal(res.status, 200);
    assert.equal(res.json.revision, 1);
    const [saved] = await list(alice);
    assert.deepEqual([saved.title, saved.content, saved.revision], ["New", "b", 1]);
    assert.equal(saved.created_at, note.created_at);
    assert.ok(saved.updated_at > note.updated_at);
  });

  test("an outdated revision gets 409 with the current note and changes nothing", async () => {
    const { json: note } = await create(alice, { title: "Start", content: "" });
    await update(alice, note.id, { title: "From laptop", content: "", revision: 0 });
    const res = await update(alice, note.id, { title: "From phone", content: "", revision: 0 });
    assert.equal(res.status, 409);
    assert.equal(res.json.note.title, "From laptop");
    assert.equal(res.json.note.revision, 1);
    assert.equal((await list(alice))[0].title, "From laptop");
  });

  test("of two saves at the same moment, only one wins", async () => {
    const { json: note } = await create(alice, { title: "Start", content: "" });
    const results = await Promise.all(
      ["A", "B"].map((title) => update(alice, note.id, { title, content: "", revision: 0 }))
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  });

  test("a note stored without a revision can be edited", async () => {
    const { json: note } = await create(alice, { title: "Old", content: "" });
    await Note.collection.updateOne({ _id: new mongoose.Types.ObjectId(note.id) }, { $unset: { __v: "" } });
    assert.equal((await list(alice))[0].revision, 0);
    const res = await update(alice, note.id, { title: "New", content: "", revision: 0 });
    assert.equal(res.status, 200);
    assert.equal(res.json.revision, 1);
  });

  test("rejects blank text, wrong types and a missing revision", async () => {
    const { json: note } = await create(alice, { title: "Keep", content: "me" });
    for (const body of [
      { title: " ", content: "", revision: 0 },
      { title: { $ne: "" }, content: "x", revision: 0 },
      { title: "x", content: "x" },
      { title: "x", content: "x", revision: "0" },
      { title: "x", content: "x", revision: { $gte: 0 } },
      { title: "x", content: "x", revision: -1 },
    ]) {
      assert.equal((await update(alice, note.id, body)).status, 400);
    }
    assert.equal((await list(alice))[0].title, "Keep");
  });
});

describe("authorization", () => {
  test("another user cannot edit a note or learn that it exists", async () => {
    const { json: note } = await create(alice, { title: "Private", content: "x" });
    for (const revision of [0, 5]) {
      const res = await update(bob, note.id, { title: "Hacked", content: "x", revision });
      assert.equal(res.status, 404);
      assert.deepEqual(res.json, { error: "Not found" });
    }
    assert.equal((await list(alice))[0].title, "Private");
  });

  test("editing cannot change the owner", async () => {
    const { json: note } = await create(alice, { title: "Mine", content: "x" });
    await update(alice, note.id, { title: "Mine", content: "y", revision: 0, userId: "user_bob", __v: 99 });
    assert.deepEqual(await list(bob), []);
    assert.equal((await list(alice))[0].revision, 1);
  });

  test("another user cannot list or delete a note", async () => {
    const { json: note } = await create(alice, { title: "Private", content: "x" });
    assert.deepEqual(await list(bob), []);
    const res = await api.request("DELETE", `/api/notes/${note.id}`, { token: bob });
    assert.equal(res.status, 404);
    assert.equal((await list(alice)).length, 1);
  });

  test("a userId in the body is ignored", async () => {
    await create(alice, { title: "Mine", content: "x", userId: "user_bob" });
    assert.equal((await list(alice)).length, 1);
    assert.deepEqual(await list(bob), []);
  });
});

describe("errors", () => {
  const cases = {
    "invalid note ID": [400, () => api.request("DELETE", "/api/notes/abc", { token: alice })],
    "invalid note ID when editing": [
      400,
      () => update(alice, "abc", { title: "x", content: "", revision: 0 }),
    ],
    "database operator as title": [400, () => create(alice, { title: { $gt: "" }, content: "x" })],
    "malformed JSON": [400, () => api.request("POST", "/api/notes", { token: alice, raw: "{bad" })],
    "oversized body": [413, () => create(alice, { title: "x", content: "a".repeat(150_000) })],
    "unknown route": [404, () => api.request("GET", "/api/nope", { token: alice })],
  };
  for (const [name, [status, send]] of Object.entries(cases)) {
    test(`${name} returns ${status} as clean JSON`, async () => {
      const res = await send();
      assert.equal(res.status, status);
      assert.equal(typeof res.json?.error, "string");
      assert.doesNotMatch(res.text, /node_modules|\bat /);
    });
  }

  test("a database failure returns 500 without details", async (t) => {
    t.mock.method(console, "error", () => {});
    t.mock.method(Note, "find", () => {
      throw new Error("secret-host refused connection");
    });
    const res = await api.request("GET", "/api/notes", { token: alice });
    assert.equal(res.status, 500);
    assert.deepEqual(res.json, { error: "Something went wrong" });
  });

  test("does not announce the framework", async () => {
    const res = await api.request("GET", "/api/notes", { token: alice });
    assert.equal(res.headers.get("x-powered-by"), null);
  });
});
