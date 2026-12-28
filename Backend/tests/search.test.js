import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_Alice");
// Differs only in capitals, which a careless sort or search would mix up.
const twin = tokenFor("user_alice");
let api;

before(async () => {
  api = await startTestServer({ limits: { perAddress: 10_000, perUser: 10_000, writesPerUser: 10_000 } });
});
beforeEach(() => api.clear());
after(() => api.stop());

const day = (n) => new Date(Date.UTC(2026, 0, n, 12));
const add = (...notes) => Note.insertMany(notes.map((n) => ({ userId: "user_Alice", ...n })), { timestamps: false });
const get = (params, token = alice) => api.request("GET", `/api/notes?${new URLSearchParams(params)}`, { token });
const titles = async (params, token) => (await get(params, token)).json.notes.map((n) => n.title);
const post = (body, token = alice) => api.request("POST", "/api/notes", { token, body });

async function allPages(params) {
  const seen = [];
  let cursor;
  do {
    const { json } = await get({ ...params, limit: "3", ...(cursor && { cursor }) });
    seen.push(...json.notes.map((n) => n.title));
    cursor = json.nextCursor;
  } while (cursor);
  return seen;
}

describe("search", () => {
  test("every word must match, in the title, text or a label's name", async () => {
    const label = await Label.create({ userId: "user_Alice", name: "Travel", nameKey: "travel" });
    await add(
      { title: "Pune trip", content: "Book the TRAIN", createdAt: day(3) },
      { title: "Train set", content: "for Ravi", createdAt: day(2) },
      { title: "Passport", content: "renew", labelIds: [label._id], createdAt: day(1) }
    );
    assert.deepEqual(await titles({ q: "train" }), ["Pune trip", "Train set"]);
    assert.deepEqual(await titles({ q: "  train   PUNE " }), ["Pune trip"]);
    assert.deepEqual(await titles({ q: "trav" }), ["Passport"]);
    assert.deepEqual(await titles({ q: "travel renew" }), ["Passport"]);
    assert.deepEqual(await titles({ q: "zebra" }), []);
    assert.equal((await get({ q: "train" })).json.total, 2);
  });

  test("finds text beyond the preview, and in other scripts", async () => {
    await add({ title: "Long", content: `${"x ".repeat(5000)}needle` }, { title: "हिन्दी नोट", content: "किराना सूची" });
    assert.deepEqual(await titles({ q: "needle" }), ["Long"]);
    assert.deepEqual(await titles({ q: "किराना" }), ["हिन्दी नोट"]);
    assert.equal((await get({ q: "needle" })).json.notes[0].preview.length, 600);
  });

  test("pattern characters are looked for as typed", async () => {
    await add({ title: "Cost", content: "50% (approx.) [a-z] $5 c++ a\\b" }, { title: "Other", content: "nothing" });
    for (const q of ["50%", "(approx.)", "[a-z]", "$5", "c++", "a\\b"]) assert.deepEqual(await titles({ q }), ["Cost"], q);
    for (const q of [".*", "^", "a|n", "(a+)+$", "\\w"]) assert.deepEqual(await titles({ q }), [], q);
  });

  test("never reaches another person's notes or labels", async () => {
    await Label.create({ userId: "user_alice", name: "Secret", nameKey: "secret" });
    await add({ title: "Mine", content: "shared word" }, { userId: "user_alice", title: "Theirs", content: "shared word" });
    for (const sort of ["newest", "oldest", "edited", "title"]) {
      assert.deepEqual(await titles({ q: "shared", sort }), ["Mine"], sort);
      assert.deepEqual(await titles({ q: "shared", sort }, twin), ["Theirs"], sort);
    }
  });

  test("refuses invalid parameters", async () => {
    for (const query of [
      `q=${"x".repeat(201)}`, "q=a&q=b", "sort=color", "sort=constructor", "view=active&view=trash", "label=abc",
      "from=yesterday", "from=2026-01-01", "to=2026-13-01T00:00:00Z", "cursor=abc",
    ]) {
      assert.equal((await api.request("GET", `/api/notes?${query}`, { token: alice })).status, 400, query.slice(0, 40));
    }
  });
});

describe("filters and order", () => {
  test("filters by label, date and view together", async () => {
    const label = await Label.create({ userId: "user_Alice", name: "Work", nameKey: "work" });
    const labelIds = [label._id];
    await add(
      { title: "Jan 1", labelIds, createdAt: day(1) }, { title: "Jan 5", labelIds, createdAt: day(5) },
      { title: "Jan 5 plain", createdAt: day(5) }, { title: "Jan 9", labelIds, createdAt: day(9) },
      { title: "Archived", labelIds, createdAt: day(5), archivedAt: day(6) }, { title: "Trashed", labelIds, createdAt: day(5), trashedAt: day(6) }
    );
    const range = { from: "2026-01-02T00:00:00+05:30", to: "2026-01-09T00:00:00+05:30" };
    assert.deepEqual(await titles({ label: label.id, ...range }), ["Jan 5"]);
    assert.deepEqual((await titles({ label: label.id, ...range, view: "all" })).sort(), ["Archived", "Jan 5"]);
    assert.deepEqual(await titles({ label: label.id, view: "trash" }), ["Trashed"]);
  });

  test("each order pages through every note once", async () => {
    await add(
      ...["banana", "Apple", "apple", "", "Cherry", "  ", "Été", "Zoo"].map((title, i) => ({
        // Pairs share dates, so the ID has to break the tie.
        title, content: "c", createdAt: day(1 + Math.floor(i / 2)), updatedAt: day(20 - Math.floor(i / 2)),
      }))
    );
    const inserted = (await Note.find().sort({ _id: 1 })).map((n) => n.title);
    assert.deepEqual(await allPages({ sort: "oldest" }), inserted);
    assert.deepEqual(await allPages({ sort: "newest" }), inserted.toReversed());
    assert.equal(new Set(await allPages({ sort: "edited" })).size, 8);
    assert.deepEqual(await allPages({ sort: "title" }), ["Apple", "apple", "banana", "Cherry", "Zoo", "Été", "", "  "]);
  });

  test("a cursor from another order is refused", async () => {
    await add({ title: "a" }, { title: "b" });
    const { nextCursor } = (await get({ limit: "1", sort: "title" })).json;
    assert.equal((await get({ limit: "1", sort: "oldest", cursor: nextCursor })).status, 400);
    for (const parts of [["title", { $ne: "" }, "a".repeat(24)], ["newest", "x", "a".repeat(24)], ["newest", 1, { $gt: "" }], ["newest"], 5]) {
      const cursor = Buffer.from(JSON.stringify(parts)).toString("base64url");
      assert.equal((await get({ sort: Array.isArray(parts) ? parts[0] : "newest", cursor })).status, 400, JSON.stringify(parts));
    }
  });

  test("pinned notes come whole with the first page and are not repeated", async () => {
    await add(...[1, 2, 3, 4, 5].map((n) => ({ title: `n${n}`, createdAt: day(n), pinned: n <= 2 })));
    const first = (await get({ limit: "2" })).json;
    assert.deepEqual(first.notes.map((n) => n.title), ["n2", "n1", "n5", "n4"]);
    assert.equal(first.total, 5);
    const second = (await get({ limit: "2", cursor: first.nextCursor })).json;
    assert.deepEqual([second.notes.map((n) => n.title), second.total, second.nextCursor], [["n3"], null, null]);
  });

  test("a trashed note that was pinned still shows in the trash", async () => {
    await add({ title: "t", pinned: true, trashedAt: day(1) });
    assert.deepEqual(await titles({ view: "trash" }), ["t"]);
  });
});

describe("formatted notes", () => {
  const body = { type: "doc", content: [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Plan" }] }, { type: "taskList", content: [{ type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [{ type: "text", text: "call bank", marks: [{ type: "bold" }] }] }] }] }] };

  test("are stored, opened, searched and listed without their formatting tree", async () => {
    const { json: note } = await post({ title: "", body, content: "ignored" });
    assert.deepEqual(note.body, body);
    assert.equal(note.content, "Plan\n☐ call bank");
    const opened = await api.request("GET", `/api/notes/${note.id}`, { token: alice });
    assert.deepEqual(opened.json.body, body);
    const [listed] = (await get({ q: "bank" })).json.notes;
    assert.equal(listed.preview, "Plan\n☐ call bank");
    assert.deepEqual([listed.body, listed.content], [undefined, undefined]);
  });

  test("a bad tree is refused and changes nothing", async () => {
    const { json: note } = await post({ title: "Keep", body });
    const bad = { type: "doc", content: [{ type: "image", attrs: { src: "x", onerror: "alert(1)" } }] };
    assert.equal((await post({ title: "x", body: bad })).status, 400);
    const res = await api.request("PUT", `/api/notes/${note.id}`, { token: alice, body: { title: "x", body: bad, revision: 0 } });
    assert.equal(res.status, 400);
    assert.deepEqual((await api.request("GET", `/api/notes/${note.id}`, { token: alice })).json.body, body);
  });

  test("a note with only empty formatting is empty", async () => {
    assert.equal((await post({ title: " ", body: { type: "doc", content: [{ type: "paragraph" }] } })).status, 400);
  });

  test("the length limit counts typed text only", async () => {
    const items = (n) => ({ type: "doc", content: [{ type: "bulletList", content: Array.from({ length: n }, () => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "क".repeat(100) }] }] })) }] });
    assert.equal((await post({ title: "max", body: items(500) })).status, 200);
    assert.equal((await post({ title: "over", body: items(501) })).status, 400);
  });

  test("opening someone else's note gives 404", async () => {
    const { json: note } = await post({ title: "Private", body });
    assert.equal((await api.request("GET", `/api/notes/${note.id}`, { token: twin })).status, 404);
    assert.equal((await api.request("GET", `/api/notes/${note.id}`)).status, 401);
  });
});

describe("sending a new note twice", () => {
  const clientKey = "123e4567-e89b-42d3-a456-426614174000";

  test("adds one note, even at the same moment", async () => {
    const results = await Promise.all([1, 2, 3].map(() => post({ title: "Once", clientKey })));
    assert.ok(results.every((r) => r.status === 200));
    assert.equal(new Set(results.map((r) => r.json.id)).size, 1);
    assert.equal(results.filter((r) => r.json.repeated).length, 2);
    assert.equal(await Note.countDocuments(), 1);
  });

  test("the same key from another person makes their own note", async () => {
    await post({ title: "Alice's", clientKey });
    const res = await post({ title: "Twin's", clientKey }, twin);
    assert.deepEqual([res.json.title, res.json.repeated], ["Twin's", undefined]);
  });

  test("notes without a key are never merged", async () => {
    await post({ title: "a" });
    await post({ title: "a" });
    assert.equal(await Note.countDocuments(), 2);
    assert.equal((await post({ title: "a", clientKey: { $ne: 1 } })).status, 400);
  });
});
