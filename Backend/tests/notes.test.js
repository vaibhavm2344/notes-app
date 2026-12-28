import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import Note from "../models/Note.js";
import { readListQuery } from "../services/listing.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
let api;

before(async () => {
  // The rate limits have their own tests in security.test.js.
  api = await startTestServer({ limits: { perAddress: 10_000, perUser: 10_000, writesPerUser: 10_000 } });
});
beforeEach(() => api.clear());
after(() => api.stop());

const create = (token, body) => api.request("POST", "/api/notes", { token, body });
const update = (token, id, body) => api.request("PUT", `/api/notes/${id}`, { token, body });
const list = async (token) => (await api.request("GET", "/api/notes", { token })).json.notes;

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

    await api.request("POST", `/api/notes/${first.json.id}/trash`, { token: alice });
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
    assert.deepEqual([saved.title, saved.preview, saved.revision], ["New", "b", 1]);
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
    await Note.updateOne({ _id: note.id }, { $unset: { __v: "" } });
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

describe("paging", () => {
  const page = (token, query) => api.request("GET", `/api/notes?${query}`, { token });

  async function addNotes(count) {
    // Several notes share one timestamp, which a date-only cursor would skip.
    const createdAt = new Date("2026-01-01T00:00:00Z");
    await Note.insertMany(
      Array.from({ length: count }, (_, i) => ({ userId: "user_alice", title: `N${i}`, createdAt }))
    );
  }

  test("walks through every note once, even with equal dates", async () => {
    await addNotes(25);
    await create(bob, { title: "Bob's", content: "" });
    const seen = [];
    let query = "limit=10";
    const sizes = [];
    for (;;) {
      const { json } = await page(alice, query);
      sizes.push(json.notes.length);
      seen.push(...json.notes.map((n) => n.title));
      if (!json.nextCursor) break;
      query = `limit=10&cursor=${json.nextCursor}`;
    }
    assert.deepEqual(sizes, [10, 10, 5]);
    assert.equal(new Set(seen).size, 25);
    assert.ok(!seen.includes("Bob's"));
  });

  test("a full last page has no next page", async () => {
    await addNotes(10);
    assert.equal((await page(alice, "limit=10")).json.nextCursor, null);
  });

  test("returns 50 by default", async () => {
    await addNotes(60);
    assert.equal((await list(alice)).length, 50);
  });

  test("someone else's cursor shows only your own notes", async () => {
    await addNotes(5);
    const { nextCursor } = (await page(alice, "limit=2")).json;
    assert.deepEqual((await page(bob, `cursor=${nextCursor}`)).json.notes, []);
  });

  test("refuses bad limits and cursors", async () => {
    for (const query of ["limit=0", "limit=101", "limit=-1", "limit=x", "cursor=abc", "cursor="]) {
      assert.equal((await page(alice, query)).status, 400, query);
    }
  });

  test("the default list uses the index and does not sort in memory", async () => {
    await addNotes(30);
    const { page: pipeline } = await readListQuery({ id: "user_alice" }, { limit: "10" });
    const explained = await Note.aggregate(pipeline).explain();
    const steps = explained.stages ?? [{ $cursor: explained }];
    const plan = JSON.stringify(steps[0].$cursor.queryPlanner.winningPlan);
    assert.match(plan, /"IXSCAN"/);
    assert.doesNotMatch(plan, /"(SORT|COLLSCAN)"/);
    assert.ok(!steps.some((step) => "$sort" in step));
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
    "oversized body": [413, () => create(alice, { title: "x", content: "a".repeat(2_100_000) })],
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
    t.mock.method(Note, "aggregate", () => {
      throw new Error("secret-host refused connection");
    });
    const res = await api.request("GET", "/api/notes", { token: alice });
    assert.equal(res.status, 500);
    assert.deepEqual(res.json, { error: "Something went wrong" });
  });

  test("a database that cannot be reached gives 503, so the app knows to try again", async (t) => {
    t.mock.method(console, "error", () => {});
    for (const name of ["MongoServerSelectionError", "MongoNetworkTimeoutError", "MongooseServerSelectionError", "PoolClearedOnNetworkError"]) {
      t.mock.method(Note, "aggregate", () => {
        throw Object.assign(new Error("secret-host"), { name });
      });
      const res = await api.request("GET", "/api/notes", { token: alice });
      assert.deepEqual([res.status, res.json], [503, { error: "The database cannot be reached" }], name);
    }
  });

  test("text at the limit saves, and one character more is refused", async () => {
    // Three-byte letters make this the largest body an allowed note can need.
    const longest = { title: "क".repeat(300), content: "क".repeat(50_000) };
    assert.equal((await create(alice, longest)).status, 200);
    const tooLong = [{ ...longest, title: "x".repeat(301) }, { ...longest, content: "x".repeat(50_001) }];
    for (const body of tooLong) {
      const res = await create(alice, body);
      assert.equal(res.status, 400);
      assert.match(res.json.error, /longer than/);
    }
  });

  test("does not announce the framework", async () => {
    const res = await api.request("GET", "/api/notes", { token: alice });
    assert.equal(res.headers.get("x-powered-by"), null);
  });
});
