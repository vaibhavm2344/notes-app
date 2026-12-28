import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import { deflateRawSync } from "node:zlib";
import Attachment from "../models/Attachment.js";
import AttachmentData from "../models/AttachmentData.js";
import Note from "../models/Note.js";
import { cleanUp } from "../services/attachments.js";
import { detectType, safeName } from "../services/fileType.js";
import { startTestServer, tokenFor } from "./helpers.js";

const alice = tokenFor("user_alice");
const bob = tokenFor("user_bob");
const limits = { perAddress: 10_000, perUser: 10_000, writesPerUser: 10_000 };
const DAY_MS = 24 * 60 * 60 * 1000;
let api;

before(async () => {
  api = await startTestServer({ limits, quotaMb: 25 });
});
beforeEach(() => api.clear());
after(() => api.stop());

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.7\n%âãÏÓ\n", "latin1");

// A small but real zip with the given files in it.
function zip(...names) {
  const parts = [];
  const list = [];
  let offset = 0;
  for (const name of names) {
    const data = deflateRawSync("x");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    parts.push(local, Buffer.from(name), data);
    list.push(entry, Buffer.from(name));
    offset += 30 + name.length + data.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

const upload = (token, data, name = "photo.png", headers = {}) =>
  api.request("POST", "/api/attachments", {
    token, raw: data, headers: { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(name), ...headers },
  });
const download = (token, id, { query = "", headers } = {}) =>
  fetch(`${api.base}/api/attachments/${id}${query}`, { headers: { ...(token && { authorization: `Bearer ${token}` }), ...headers } });
const image = (id) => ({ type: "image", attrs: { id, alt: "" } });
const bodyWith = (...nodes) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "t" }] }, ...nodes] });
const save = (token, body, note) =>
  note
    ? api.request("PUT", `/api/notes/${note.id}`, { token, body: { title: "", body, revision: note.revision } })
    : api.request("POST", "/api/notes", { token, body: { title: "", body } });
const count = async () => [await Attachment.countDocuments(), await AttachmentData.countDocuments()];

describe("file types come from the bytes", () => {
  test("recognizes the supported kinds", () => {
    const cases = {
      png: PNG, jpg: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), gif: Buffer.from("GIF89a"), pdf: PDF, txt: Buffer.from("नमस्ते\r\n\tHello"),
      webp: Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]),
      docx: zip("[Content_Types].xml", "word/document.xml"), xlsx: zip("[Content_Types].xml", "xl/workbook.xml", "xl/printerSettings/printerSettings1.bin"),
      pptx: zip("[Content_Types].xml", "ppt/presentation.xml"),
    };
    for (const [extension, data] of Object.entries(cases)) assert.equal(detectType(data)?.extension, extension);
  });

  test("refuses everything else", () => {
    const cases = {
      empty: Buffer.alloc(0), program: Buffer.from([0x4d, 0x5a, 0x90, 0x00]), "plain zip": zip("a.txt"),
      "cut-off zip": zip("[Content_Types].xml", "word/document.xml").subarray(0, 60), "tiny zip": Buffer.from("PK\x03\x04"),
      "Word with macros": zip("[Content_Types].xml", "word/document.xml", "word/vbaProject.bin"),
      "bad text": Buffer.from([0x61, 0xff, 0xfe]), "text with nulls": Buffer.from("a\0b"),
      "zip that lies about its list": (() => { const z = zip("[Content_Types].xml", "word/a"); z.writeUInt32LE(0xfffffff0, z.length - 6); return z; })(),
    };
    for (const [name, data] of Object.entries(cases)) assert.equal(detectType(data), null, name);
  });

  test("a page or drawing with scripts is only ever plain text", () => {
    for (const text of ["<html><script>alert(1)</script>", '<svg onload="alert(1)"/>']) {
      assert.equal(detectType(Buffer.from(text)).type, "text/plain");
    }
  });

  test("names are made safe and match the real type", () => {
    const cases = [
      ["photo.jpg", "jpg", "photo.jpg"], ["photo.jpeg", "jpg", "photo.jpeg"], ["photo.jpg.exe", "png", "photo.jpg.png"], ["page.html", "txt", "page.txt"],
      ["../../etc/passwd", "txt", "passwd.txt"], ["C:\\Users\\me\\bill.pdf", "pdf", "bill.pdf"], ["data.csv", "txt", "data.csv"],
      ["a\u202Egpj.exe", "png", "agpj.png"], ["a\r\nSet-Cookie: x.txt", "txt", "aSet-Cookie x.txt"], ['"quote".txt', "txt", "quote.txt"],
      ["", "pdf", "file.pdf"], [undefined, "pdf", "file.pdf"], ["....", "pdf", "file.pdf"], ["बिल.pdf", "pdf", "बिल.pdf"], [`${"x".repeat(500)}.pdf`, "pdf", `${"x".repeat(100)}.pdf`],
    ];
    for (const [name, extension, expected] of cases) assert.equal(safeName(name, extension), expected);
  });
});

describe("uploading and downloading", () => {
  test("a photo comes back unchanged, shown in the page, with safe headers", async () => {
    const { status, json: file } = await upload(alice, PNG, "My cat.png");
    assert.equal(status, 200);
    assert.deepEqual({ ...file, id: null }, { id: null, name: "My cat.png", type: "image/png", size: PNG.length });
    const res = await download(alice, file.id);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), PNG);
    assert.equal(res.headers.get("content-type"), "image/png");
    assert.match(res.headers.get("content-disposition"), /^inline; filename="My cat.png"/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.match(res.headers.get("content-security-policy"), /default-src 'none'/);
    assert.match(res.headers.get("cache-control"), /private, no-cache/);
    assert.match((await download(alice, file.id, { query: "?download" })).headers.get("content-disposition"), /^attachment/);
  });

  test("other files are always downloads", async () => {
    const { json: file } = await upload(alice, Buffer.from("<script>alert(1)</script>"), "x.html");
    const res = await download(alice, file.id);
    assert.equal(res.headers.get("content-type"), "text/plain; charset=utf-8");
    assert.match(res.headers.get("content-disposition"), /^attachment; filename="?x\.txt/);
  });

  test("a copy in the browser still needs permission", async () => {
    const { json: file } = await upload(alice, PNG);
    // What a browser sends for a copy it must check first.
    const headers = { "if-none-match": `"${file.id}"`, "cache-control": "max-age=0" };
    assert.equal((await download(alice, file.id, { headers })).status, 304);
    assert.equal((await download(bob, file.id, { headers })).status, 404);
    assert.equal((await download(undefined, file.id, { headers })).status, 401);
  });

  test("refuses unsupported, empty and oversized files, and other content types", async () => {
    assert.equal((await upload(alice, Buffer.from([0x4d, 0x5a, 0x90, 0]))).status, 400);
    assert.equal((await upload(alice, "")).status, 400);
    assert.equal((await upload(alice, Buffer.alloc(10 * 1024 * 1024 + 1, "a"))).status, 413);
    for (const type of ["text/plain", "multipart/form-data; boundary=x", "application/json"]) {
      assert.equal((await upload(alice, "{}", "x", { "content-type": type })).status, 400, type);
    }
    assert.equal((await upload(alice, PNG, "x", { "x-file-name": "%E0%A4%A" })).status, 400);
    assert.deepEqual(await count(), [0, 0]);
  });

  test("each person has limited space", async () => {
    const big = Buffer.alloc(9 * 1024 * 1024, "a");
    const statuses = [];
    for (let i = 0; i < 3; i += 1) statuses.push((await upload(alice, big)).status);
    assert.deepEqual(statuses, [200, 200, 400]);
    assert.equal((await upload(bob, big)).status, 200);
  });

  test("nobody else can open a file, not even a super admin", async () => {
    const { json: file } = await upload(alice, PNG);
    assert.equal((await download(bob, file.id)).status, 404);
    assert.equal((await download(undefined, file.id)).status, 401);
    assert.equal((await download(alice, "abc")).status, 400);
    assert.equal((await download(alice, "507f1f77bcf86cd799439011")).status, 404);
  });
});

describe("files in notes", () => {
  test("a note can show your own files only", async () => {
    const { json: file } = await upload(alice, PNG);
    assert.equal((await save(bob, bodyWith(image(file.id)))).status, 400);
    assert.equal((await save(alice, bodyWith(image("507f1f77bcf86cd799439011")))).status, 400);
    const { json: note } = await save(alice, bodyWith(image(file.id)));
    assert.equal(note.cover_id, file.id);
    const [listed] = (await api.request("GET", "/api/notes", { token: alice })).json.notes;
    assert.equal(listed.cover_id, file.id);
    assert.deepEqual(listed.preview_body, bodyWith());
  });

  test("a note with nothing but a photo is not empty", async () => {
    const { json: file } = await upload(alice, PNG);
    assert.equal((await save(alice, { type: "doc", content: [image(file.id)] })).status, 200);
  });

  test("a file outlives its note only while another note shows it", async () => {
    const { json: file } = await upload(alice, PNG);
    const [a, b] = [(await save(alice, bodyWith(image(file.id)))).json, (await save(alice, bodyWith(image(file.id)))).json];
    const destroy = async (note) => {
      await api.request("POST", `/api/notes/${note.id}/trash`, { token: alice });
      await api.request("DELETE", `/api/notes/${note.id}`, { token: alice });
    };
    await destroy(a);
    assert.deepEqual(await count(), [1, 1]);
    await destroy(b);
    assert.deepEqual(await count(), [0, 0]);
  });

  test("a list names the first file of each note, other than the photo it shows", async () => {
    const [photo, second, pdf] = [(await upload(alice, PNG)).json, (await upload(alice, PNG)).json, (await upload(alice, PDF, "bill.pdf")).json];
    const file = { type: "file", attrs: { id: pdf.id, name: pdf.name, size: pdf.size } };
    const made = [await save(alice, bodyWith(image(photo.id))), await save(alice, bodyWith(image(photo.id), image(second.id))), await save(alice, bodyWith(image(photo.id), file))];
    const listed = (await api.request("GET", "/api/notes?sort=oldest", { token: alice })).json.notes;
    assert.deepEqual(listed.map((n) => [n.file_name, n.file_count]), [[null, 1], ["Photo", 2], ["bill.pdf", 2]]);
    assert.deepEqual(made.map((m) => m.json.file_name), [null, "Photo", "bill.pdf"]);
  });

  test("emptying the trash removes its files at once", async () => {
    const [keep, drop] = [(await upload(alice, PNG)).json, (await upload(alice, PNG)).json];
    await save(alice, bodyWith(image(keep.id)));
    const { json: note } = await save(alice, bodyWith(image(drop.id)));
    await api.request("POST", `/api/notes/${note.id}/trash`, { token: alice });
    await api.request("DELETE", "/api/trash", { token: alice });
    assert.deepEqual((await Attachment.find()).map((f) => f.id), [keep.id]);
  });

  test("a removed photo stays for a day, so undo works, and is then deleted", async () => {
    const { json: file } = await upload(alice, PNG);
    let { json: note } = await save(alice, bodyWith(image(file.id)));
    ({ json: note } = await save(alice, bodyWith(), note));
    await cleanUp();
    assert.deepEqual(await count(), [1, 1]);
    ({ json: note } = await save(alice, bodyWith(image(file.id)), note));
    await cleanUp(Date.now() + 2 * DAY_MS);
    assert.deepEqual(await count(), [1, 1], "kept because the note shows it again");
    await save(alice, bodyWith(), note);
    await cleanUp(Date.now() + 2 * DAY_MS);
    assert.deepEqual(await count(), [0, 0]);
  });

  test("clean-up finds files of notes that MongoDB removed from the trash", async () => {
    const [gone, kept] = [(await upload(alice, PNG)).json, (await upload(alice, PNG)).json];
    const { json: note } = await save(alice, bodyWith(image(gone.id)));
    await save(alice, bodyWith(image(kept.id)));
    await Note.deleteOne({ _id: note.id });
    await cleanUp(); // Starts the countdown.
    assert.deepEqual(await count(), [2, 2]);
    await cleanUp(Date.now() + 2 * DAY_MS);
    assert.deepEqual((await Attachment.find()).map((f) => f.id), [kept.id]);
  });

  test("clean-up removes unused uploads and bytes without a record", async () => {
    await upload(alice, PNG);
    await AttachmentData.create({ data: PNG });
    await cleanUp();
    assert.deepEqual(await count(), [1, 2]);
    await cleanUp(Date.now() + 2 * DAY_MS);
    assert.deepEqual(await count(), [0, 0]);
  });
});

test("notes formatted before previews were stored still get one", async () => {
  const body = { type: "doc", content: [{ type: "codeBlock", content: [{ type: "text", text: "x = 1" }] }] };
  await Note.collection.insertOne({ userId: "user_alice", title: "", content: "x = 1", body, createdAt: new Date(), updatedAt: new Date(), __v: 0 });
  const [listed] = (await api.request("GET", "/api/notes", { token: alice })).json.notes;
  assert.deepEqual([listed.preview_body, listed.cover_id, listed.body], [body, null, undefined]);
});
