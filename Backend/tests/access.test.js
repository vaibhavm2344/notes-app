import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import Attachment from "../models/Attachment.js";
import AttachmentData from "../models/AttachmentData.js";
import Folder from "../models/Folder.js";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import NoteVersion from "../models/NoteVersion.js";
import User from "../models/User.js";
import { startTestServer, tokenFor } from "./helpers.js";

// Tries every route as everyone who should not get in, with real IDs. A route
// that is added to the app but not here fails the first test below.

const owner = tokenFor("user_owner");
const PNG = Buffer.from("89504e470d0a1a0a", "hex");
let api;
let ids;

before(async () => {
  api = await startTestServer({ limits: { perAddress: 100_000, perUser: 100_000, writesPerUser: 100_000 } });
});
after(() => api.stop());

const call = async (method, path, token, body) => (await api.request(method, path, { token, body })).json;
const upload = (token) =>
  api.request("POST", "/api/attachments", { token, raw: PNG, headers: { "content-type": "application/octet-stream", "x-file-name": "a.png" } });

beforeEach(async () => {
  await api.clear();
  const folder = await call("POST", "/api/folders", owner, { name: "Private folder" });
  const label = await call("POST", "/api/labels", owner, { name: "Private label" });
  const file = (await upload(owner)).json;
  const note = await call("POST", "/api/notes", owner, { title: "Private note", content: "secret words", labelIds: [label.id], folderId: folder.id });
  await call("PUT", `/api/notes/${note.id}`, owner, { title: "Private note", content: "secret words two", revision: 0, keepCurrent: true });
  const trashed = await call("POST", "/api/notes", owner, { title: "Private trash" });
  await call("POST", `/api/notes/${trashed.id}/trash`, owner);
  ids = { folder: folder.id, label: label.id, file: file.id, note: note.id, trashed: trashed.id };
});

const TEXT = { title: "stolen", content: "stolen", revision: 1 };

// Each names something of the owner. [method, path, body]
const ROUTES = [
  ["GET", "/api/notes/:note"],
  ["PUT", "/api/notes/:note", TEXT],
  ["PATCH", "/api/notes/:note", { pinned: true, color: "red" }],
  ["POST", "/api/notes/:note/trash"],
  ["POST", "/api/notes/:trashed/restore"],
  ["DELETE", "/api/notes/:trashed"],
  ["GET", "/api/notes/:note/versions"],
  ["GET", "/api/notes/:note/versions/0"],
  ["POST", "/api/notes/:note/versions/0/restore", { revision: 1 }],
  ["GET", "/api/attachments/:file"],
  ["PATCH", "/api/labels/:label", { name: "stolen" }],
  ["DELETE", "/api/labels/:label"],
  ["PATCH", "/api/folders/:folder", { name: "stolen" }],
  ["DELETE", "/api/folders/:folder"],
];

// These work for anyone signed in, on their own things only.
const OWN = [
  ["GET", "/api/notes"], ["GET", "/api/counts"], ["GET", "/api/labels"], ["GET", "/api/folders"],
  ["POST", "/api/notes", { title: "x" }], ["POST", "/api/labels", { name: "x" }], ["POST", "/api/folders", { name: "x" }],
  ["DELETE", "/api/trash"], ["POST", "/api/attachments"],
];

const fill = (path) => path.replace(/:(\w+)/g, (all, name) => ids[name]);
const everything = async () =>
  JSON.stringify(await Promise.all([Note, NoteVersion, Label, Folder, Attachment, AttachmentData].map((m) => m.find().sort({ _id: 1 }).lean())));

test("every route of the API is covered here", async () => {
  const { readdir, readFile } = await import("node:fs/promises");
  const folder = new URL("../routes/", import.meta.url);
  const found = [];
  for (const file of await readdir(folder)) {
    if (file === "webhooks.js") continue; // Clerk's own route, tested in security.test.js.
    const base = `/api/${file.replace(".js", "")}`;
    for (const [, method, path] of (await readFile(new URL(file, folder), "utf8")).matchAll(/router\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)) {
      found.push(`${method.toUpperCase()} ${base}${path === "/" ? "" : path}`);
    }
  }
  const general = (path) => path.replace(/:(note|trashed|file|label|folder)\b/, ":id").replace(/versions\/0/, "versions/:revision");
  const covered = [...ROUTES, ...OWN].map(([method, path]) => `${method} ${general(path)}`);
  assert.deepEqual([...new Set(found)].sort(), [...new Set(covered)].sort());
});

describe("who gets in", () => {
  test("nobody without signing in", async () => {
    const before = await everything();
    for (const [method, path, body] of [...ROUTES, ...OWN]) {
      const res = await api.request(method, fill(path), { body });
      assert.equal(res.status, 401, `${method} ${path}`);
      assert.doesNotMatch(res.text, /private|secret/i);
    }
    assert.equal(await everything(), before);
  });

  for (const role of ["user", "admin", "super_admin"]) {
    test(`another person cannot reach anything, as ${role}`, async () => {
      const other = tokenFor("user_other");
      await call("GET", "/api/notes", other); // Makes their record.
      await User.updateOne({ _id: "user_other" }, { role });
      const before = await everything();
      for (const [method, path, body] of ROUTES) {
        const res = await api.request(method, fill(path), { token: other, body });
        assert.equal(res.status, 404, `${method} ${path}`);
        assert.doesNotMatch(res.text, /private|secret/i);
      }
      for (const [method, path] of OWN.filter(([m]) => m === "GET")) {
        assert.doesNotMatch((await api.request(method, path, { token: other })).text, /private|secret/i, path);
      }
      await api.request("DELETE", "/api/trash", { token: other });
      assert.equal(await everything(), before, "nothing changed");
    });

    test(`another person cannot use the owner's label, folder or file, as ${role}`, async () => {
      const other = tokenFor("user_other");
      await call("GET", "/api/notes", other);
      await User.updateOne({ _id: "user_other" }, { role });
      const body = { type: "doc", content: [{ type: "image", attrs: { id: ids.file, alt: "" } }] };
      for (const attempt of [{ labelIds: [ids.label] }, { folderId: ids.folder }, { body }]) {
        assert.equal((await api.request("POST", "/api/notes", { token: other, body: { title: "x", ...attempt } })).status, 400);
      }
      assert.equal((await api.request("POST", "/api/folders", { token: other, body: { name: "x", parentId: ids.folder } })).status, 400);
      for (const filter of [`label=${ids.label}`, `folder=${ids.folder}`]) {
        assert.deepEqual((await call("GET", `/api/notes?${filter}`, other)).notes, []);
      }
    });
  }

  test("a suspended owner cannot reach even their own things", async () => {
    await User.updateOne({ _id: "user_owner" }, { status: "suspended" });
    const before = await everything();
    for (const [method, path, body] of [...ROUTES, ...OWN]) {
      assert.equal((await api.request(method, fill(path), { token: owner, body })).status, 403, `${method} ${path}`);
    }
    assert.equal(await everything(), before);
  });
});
