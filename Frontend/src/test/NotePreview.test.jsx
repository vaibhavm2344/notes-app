import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import NotePreview from "../components/NotePreview";

const text = (value, ...marks) => ({ type: "text", text: value, marks: marks.map((type) => ({ type })) });
const p = (...content) => ({ type: "paragraph", content });
const show = (...content) => render(<NotePreview words={[]} body={{ type: "doc", content }} />).container;

test("each format looks different on a card", () => {
  const box = show(
    { type: "heading", attrs: { level: 1 }, content: [text("Title")] },
    p(text("b", "bold"), text("i", "italic"), text("u", "underline"), text("s", "strike"), text("c", "code"), text("both", "bold", "italic")),
    { type: "codeBlock", content: [text("x = 1")] },
    { type: "blockquote", content: [p(text("said"))] },
    { type: "bulletList", content: [{ type: "listItem", content: [p(text("dot"))] }] },
    { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [p(text("three"))] }] },
    { type: "horizontalRule" },
    { type: "file", attrs: { id: "x", name: "bill.pdf", size: 1 } }
  );
  expect(box.querySelector("[data-format=heading]")).toHaveTextContent("Title");
  for (const [tag, content] of Object.entries({ strong: "b", em: "i", u: "u", s: "s", "p code, div > code": "c", pre: "x = 1", blockquote: "said", "ul li": "dot", "ol[start='3'] li": "three" })) {
    expect(box.querySelector(tag), tag).toHaveTextContent(content);
  }
  expect(box.querySelector("em strong, strong em")).toHaveTextContent("both");
  expect(box.querySelector("hr")).toBeInTheDocument();
  expect(box).not.toHaveTextContent("bill.pdf"); // The card names files by itself.
});

test("checklists show what is done", () => {
  const item = (value, checked) => ({ type: "taskItem", attrs: { checked }, content: [p(text(value))] });
  show({ type: "taskList", content: [item("milk", true), item("tea", false)] });
  expect(screen.getByTitle("Done:")).toBeInTheDocument();
  expect(screen.getByTitle("To do:")).toBeInTheDocument();
});

test("text that looks like HTML stays text, and links cannot be followed", () => {
  const box = show(p(text("<img src=x onerror=alert(1)>")), p({ type: "text", text: "go", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }));
  expect(box.querySelector("img, a")).toBeNull();
  expect(box).toHaveTextContent("<img src=x onerror=alert(1)>");
  expect(box.innerHTML).not.toContain("javascript:");
});
