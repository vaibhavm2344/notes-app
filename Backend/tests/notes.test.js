import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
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
const list = async (token) => (await api.request("GET", "/api/notes", { token })).json;

describe("authentication", () => {
  const routes = [
    ["GET", "/api/notes"],
    ["POST", "/api/notes"],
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

describe("authorization", () => {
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
