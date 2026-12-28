import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { cleanBody } from "../services/richText.js";

const text = (value, ...marks) => ({ type: "text", ...(marks.length > 0 && { marks }), text: value });
const node = (type, ...content) => ({ type, content });
const p = (...content) => node("paragraph", ...content);
const doc = (...content) => node("doc", ...content);
const link = (href) => doc(p(text("x", { type: "link", attrs: { href } })));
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
    for (const type of ["image", "iframe", "script", "html", "table", "constructor", "__proto__", "toString", "", null, 5]) {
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
