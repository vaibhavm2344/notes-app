import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { cleanBody, startOf } from "../services/richText.js";

const text = (value, ...marks) => ({ type: "text", ...(marks.length > 0 && { marks }), text: value });
const node = (type, ...content) => ({ type, content });
const p = (...content) => node("paragraph", ...content);
const doc = (...content) => node("doc", ...content);
const link = (href) => doc(p(text("x", { type: "link", attrs: { href } })));
const FILE = "507f1f77bcf86cd799439011";
const refused = (body) => assert.throws(() => cleanBody(body), { status: 400 });

describe("allowed formatting", () => {
  test("every supported feature is kept exactly", () => {
    const body = doc(
      { type: "heading", attrs: { level: 2 }, content: [text("Title")] },
      p(...["bold", "italic", "underline", "strike", "code"].map((type) => text(type, { type })), { type: "hardBreak" }, text("both", { type: "bold" }, { type: "italic" })),
      node("bulletList", node("listItem", p(text("a")), node("bulletList", node("listItem", p(text("nested")))))),
      { type: "orderedList", attrs: { start: 3 }, content: [node("listItem", p(text("b")))] },
      node("taskList", { type: "taskItem", attrs: { checked: true }, content: [p(text("done"))] }),
      node("blockquote", p(text("said"))),
      node("codeBlock", text("<script>alert(1)</script>")),
      { type: "horizontalRule" },
      { type: "image", attrs: { id: FILE, alt: "A cat" } },
      { type: "file", attrs: { id: FILE, name: "a.pdf", size: 10 } },
      { type: "paragraph" }
    );
    assert.deepEqual(cleanBody(body).body, body);
  });

  test("plain text keeps the words, lists and ticks", () => {
    const { text: plain, length } = cleanBody(
      doc(
        p(text("one"), { type: "hardBreak" }, text("two")),
        { type: "paragraph" },
        node("bulletList", node("listItem", p(text("a")), node("bulletList", node("listItem", p(text("b"))))), node("listItem", p(text("c")))),
        { type: "orderedList", attrs: { start: 9 }, content: [node("listItem", p(text("d"))), node("listItem", p(text("e")))] },
        node("taskList", { type: "taskItem", attrs: { checked: true }, content: [p(text("f"))] }, { type: "taskItem", content: [p(text("g"))] })
      )
    );
    assert.equal(plain, "one\ntwo\n\n• a\n   • b\n• c\n9. d\n10. e\n☑ f\n☐ g");
    assert.equal(length, 13); // Only what was typed counts towards the limit.
  });
});

describe("dangerous or malformed input", () => {
  test("unknown settings are dropped", () => {
    const { body } = cleanBody(
      doc({
        type: "paragraph",
        attrs: { onclick: "alert(1)", style: "position:fixed", class: "x" },
        onload: "alert(1)",
        content: [{ type: "text", text: "x", html: "<img>", marks: [{ type: "link", attrs: { href: "https://a.example/", target: "_top", onclick: "x" } }] }],
      })
    );
    assert.deepEqual(body, doc(p(text("x", { type: "link", attrs: { href: "https://a.example/" } }))));
  });

  test("only safe links are accepted", () => {
    for (const href of ["https://a.example/x?y=1#z", "http://a.example/", "mailto:a@b.example", "tel:+911234567890"]) {
      assert.equal(cleanBody(link(href)).body.content[0].content[0].marks[0].attrs.href, href);
    }
    for (const href of [
      "javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "java\nscript:alert(1)", "\u0001javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>", "vbscript:x", "file:///etc/passwd", "blob:https://a.example/1",
      "/relative", "//a.example", "", null, undefined, { toString: "x" }, ["https://a.example"], `https://a.example/${"x".repeat(2000)}`,
    ]) refused(link(href));
  });

  test("unknown nodes and marks are refused", () => {
    for (const type of ["img", "iframe", "script", "html", "table", "constructor", "__proto__", "toString", "", null, 5]) {
      refused(doc({ type }));
      refused(doc(p(text("x", { type }))));
    }
    refused(JSON.parse('{"type":"doc","content":[{"type":"paragraph","__proto__":{"content":[]},"attrs":[]}]}'));
  });

  test("nodes in the wrong place are refused", () => {
    for (const body of [
      doc(), doc(text("loose")), doc(node("listItem", p())), doc(node("bulletList")), doc(node("bulletList", p())),
      doc(node("bulletList", node("listItem"))), doc(node("taskList", node("listItem", p()))),
      doc(node("bulletList", node("listItem", node("bulletList", node("listItem", p()))))),
      doc(p(p())), doc(node("blockquote")), doc(doc(p())), doc(node("codeBlock", text("x", { type: "bold" }))),
      doc(node("codeBlock", { type: "hardBreak" })), doc(node("horizontalRule", text("x"))),
    ]) refused(body);
  });

  test("wrong types are refused", () => {
    for (const body of [
      "text", 5, [], {}, { type: "paragraph" }, { type: "doc", content: "x" }, { type: "doc", content: [null] }, doc("x"),
      doc(p({ type: "text" })), doc(p(text(""))), doc(p(text({ $ne: "" }))), doc(p({ type: "text", text: "x", marks: "bold" })),
      doc(p(text("x", { type: "bold" }, { type: "bold" }))), doc(p(text("x", null))), doc({ type: "paragraph", attrs: "x" }),
      doc({ type: "heading" }), doc({ type: "heading", attrs: { level: 4 } }), doc({ type: "heading", attrs: { level: "1" } }),
      doc({ type: "orderedList", attrs: { start: -1 }, content: [node("listItem", p())] }),
      doc(node("taskList", { type: "taskItem", attrs: { checked: "yes" }, content: [p()] })),
    ]) refused(body);
  });

  test("very deep and very large trees are refused quickly", () => {
    let deep = p(text("x"));
    for (let i = 0; i < 5000; i += 1) deep = node("blockquote", deep);
    refused(doc(deep));
    refused(doc(...Array.from({ length: 20_001 }, () => ({ type: "paragraph" }))));
  });
});

describe("photos and files", () => {
  const image = (attrs) => ({ type: "image", attrs });
  const other = "507f1f77bcf86cd799439012";

  test("lists each file once, with the first photo as the cover", () => {
    const pdf = { type: "file", attrs: { id: other, name: "bill.pdf", size: 5 } };
    const result = cleanBody(doc(pdf, node("blockquote", image({ id: FILE })), image({ id: FILE, alt: "Cat" })));
    assert.deepEqual([result.files, result.cover, result.length], [[other, FILE], FILE, 0]);
    assert.equal(result.text, "[File: bill.pdf]\n[Photo]\n[Photo: Cat]");
  });

  test("addresses and extra settings cannot get in", () => {
    for (const id of ["https://evil.example/x.png", "../x", "", null, 5, { $ne: 1 }, `${FILE}x`]) refused(doc(image({ id })));
    refused(doc({ type: "image" }));
    refused(doc(p(image({ id: FILE }))));
    const { body } = cleanBody(doc(image({ id: FILE, src: "https://evil.example/x.png", onerror: "alert(1)" })));
    assert.deepEqual(body.content[0].attrs, { id: FILE, alt: "" });
  });
});

describe("previews", () => {
  test("keep the formatting, leave out photos and stay short", () => {
    const start = startOf(
      doc(
        { type: "image", attrs: { id: FILE, alt: "" } },
        { type: "heading", attrs: { level: 1 }, content: [text("Title", { type: "bold" })] },
        node("bulletList", node("listItem", p(text("x".repeat(390)))), node("listItem", p(text("yyyyyzz"))), node("listItem", p(text("gone")))),
        node("codeBlock", text("gone"))
      )
    );
    assert.deepEqual(start.content.map((n) => n.type), ["heading", "bulletList"]);
    assert.deepEqual(start.content[0].content[0].marks, [{ type: "bold" }]);
    assert.equal(start.content[1].content.length, 2);
    assert.equal(start.content[1].content[1].content[0].content[0].text, "yyyyy");
    assert.equal(startOf(doc(...Array.from({ length: 50 }, () => ({ type: "paragraph" })))).content.length, 12);
    assert.equal(startOf(doc({ type: "image", attrs: { id: FILE, alt: "" } })), null);
  });
});

test("a code block keeps a language that is known, and drops any other", () => {
  const languageIn = (language) => cleanBody({ type: "doc", content: [{ type: "codeBlock", attrs: { language } }] }).body.content[0].attrs;
  assert.deepEqual(languageIn("python"), { language: "python" });
  assert.deepEqual(languageIn("JS"), { language: "javascript" });
  for (const odd of [null, undefined, "klingon", "constructor", "__proto__", 5, { $ne: null }, "<script>"]) {
    assert.equal(languageIn(odd), undefined, String(odd));
  }
});
