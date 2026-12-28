import { getSchema } from "@tiptap/core";
import { expect, test } from "vitest";
import { cleanBody, SUPPORTED } from "../../../Backend/services/richText.js";
import * as serverLanguages from "../../../Backend/services/languages.js";
import * as languages from "../editor/languages";
import { bodyFromText, isSameBody, linkFromInput, measure, safeLink } from "../editor/content";
import { extensions } from "../editor/extensions";
import { countText, dayRange, sortNotes } from "../notesView";
import { insideOf, toTree, unfolded } from "../folders";
import { TEMPLATES } from "../templates";
import { makeNote } from "./fakeServer";

test("the server accepts everything the editor can make", () => {
  const schema = getSchema(extensions);
  expect(Object.keys(schema.nodes).sort()).toEqual([...SUPPORTED.nodes].sort());
  expect(Object.keys(schema.marks).sort()).toEqual([...SUPPORTED.marks].sort());
});

test("an old plain-text note opens unchanged and saves as the same text", () => {
  for (const text of ["one", "one\n\n  two  \n", "", "\n", "<b>not html</b>"]) {
    expect(cleanBody(bodyFromText(text)).text).toBe(text);
  }
});

test("a saved body counts as the same as the one sent", () => {
  const sent = {
    type: "doc",
    content: [
      { type: "orderedList", attrs: { start: 1, type: null }, content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "https://a.example", target: "_blank", rel: "x", class: null } }, { type: "bold" }] }] }] }] },
      { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "y" }] },
    ],
  };
  const { body, length, text } = cleanBody(sent);
  expect(isSameBody(sent, body)).toBe(true);
  expect(measure(body).length).toBe(length);
  expect(text).toBe("1. x\ny");
  expect(isSameBody(sent, bodyFromText("x\ny"))).toBe(false);
});

test("links: completes addresses and refuses scripts", () => {
  expect(linkFromInput(" example.com/a ")).toBe("https://example.com/a");
  expect(linkFromInput("localhost:3000")).toBe("https://localhost:3000/");
  expect(linkFromInput("a@b.example")).toBe("mailto:a@b.example");
  expect(linkFromInput("tel:12345")).toBe("tel:12345");
  for (const bad of ["javascript:alert(1)", "JAVASCRIPT:alert(1)", "java\tscript:alert(1)", "data:text/html,x", "vbscript:x", "", "https://"]) {
    expect(safeLink(linkFromInput(bad)), bad).toBe("");
  }
});

test("counts words in any script", () => {
  expect(countText(measure(bodyFromText("Don't stop\nनमस्ते दुनिया")))).toBe("4 words, 23 characters");
  expect(countText({ text: "", length: 0 })).toBe("0 words, 0 characters");
});

test("sorts titles like the server: capitals ignored, untitled last", () => {
  const notes = ["b", "", "C", "a", "Été"].map((title, i) => makeNote(String(i), title));
  expect(sortNotes(notes, "title").map((n) => n.title)).toEqual(["a", "b", "C", "Été", ""]);
});

test("a day range covers both days completely, in local time", () => {
  const { from, to } = dayRange({ from: "2026-01-31", to: "2026-01-31" });
  expect(new Date(to) - new Date(from)).toBe(24 * 60 * 60 * 1000);
  expect(new Date(from).getHours()).toBe(0);
  expect(dayRange({ from: "", to: "" })).toEqual({ from: "", to: "" });
});

test("the server accepts every template", () => {
  expect(TEMPLATES.map((t) => t.name)).toEqual(["Meeting notes", "Daily journal", "Study notes", "Project plan", "Weekly plan", "Personal note"]);
  for (const { make } of TEMPLATES) {
    const { body } = make();
    expect(isSameBody(cleanBody(body).body, body)).toBe(true);
  }
});

test("folders: sorts the tree by name, and copes with missing parents and loops", () => {
  const f = (id, name, parent_id = null) => ({ id, name, parent_id });
  const folders = [f("b", "beta"), f("a2", "Item 10", "a"), f("a", "Alpha"), f("a1", "Item 9", "a"), f("x", "Lost", "gone"), f("p", "P", "q"), f("q", "Q", "p")];
  expect(toTree(folders).map((t) => [t.depth, t.fullName])).toEqual([
    [0, "Alpha"], [1, "Alpha / Item 9"], [1, "Alpha / Item 10"], [0, "beta"], [0, "Lost"],
  ]);
  expect([...insideOf(folders, "a")]).toEqual(["a", "a2", "a1"]);
  expect([...insideOf(folders, "p")]).toEqual(["p", "q"]);
});

test("folders can be folded away, but never hide the one being viewed", () => {
  const tree = toTree([["a", null], ["b", "a"], ["c", "b"], ["d", null]].map(([id, parent_id]) => ({ id, name: id, parent_id })));
  const shown = (...args) => unfolded(tree, ...args).map((f) => `${f.id}${f.hasInside ? (f.isOpen ? "-" : "+") : ""}`);
  expect(shown(new Set())).toEqual(["a-", "b-", "c", "d"]);
  expect(shown(new Set(["a"]))).toEqual(["a+", "d"]);
  expect(shown(new Set(["b", "gone"]))).toEqual(["a-", "b+", "d"]);
  expect(shown(new Set(["a", "b"]), "c")).toEqual(["a-", "b-", "c", "d"]);
  expect(shown(new Set(["a", "b"]), "b")).toEqual(["a-", "b+", "d"]);
});

test("the app and the server know the same code languages", () => {
  expect(languages.LANGUAGES).toEqual(serverLanguages.LANGUAGES);
  const names = ["JS", "tsx", "html", "c++", "sh", "constructor", "klingon", null, 5];
  expect(names.map(languages.languageOf)).toEqual(["javascript", "typescript", "xml", "cpp", "bash", null, null, null, null]);
  expect(names.map(serverLanguages.languageOf)).toEqual(names.map(languages.languageOf));
  const code = (language) => ({ type: "doc", content: [{ type: "codeBlock", attrs: { language }, content: [{ type: "text", text: "x" }] }] });
  for (const language of [null, "python", "js", "klingon"]) {
    expect(isSameBody(cleanBody(code(language)).body, code(language)), language).toBe(true);
  }
  expect(isSameBody(code("python"), code("java"))).toBe(false);
});
