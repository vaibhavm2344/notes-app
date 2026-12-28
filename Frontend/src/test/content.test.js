import { getSchema } from "@tiptap/core";
import { expect, test } from "vitest";
import { cleanBody, SUPPORTED } from "../../../Backend/services/richText.js";
import { bodyFromText, isSameBody, linkFromInput, measure, safeLink } from "../editor/content";
import { extensions } from "../editor/extensions";
import { countText, dayRange, sortNotes } from "../notesView";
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
