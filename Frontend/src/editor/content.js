import { languageOf } from "./languages";

// Helpers for formatted text that do not need the editor itself, so the rest
// of the app can use them without loading it.

const LINK_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

// The same rule as Backend/services/richText.js. Returns "" for a bad link.
export function safeLink(href) {
  try {
    const url = new URL(href);
    return LINK_PROTOCOLS.includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

// Turns what someone types, such as "example.com", into a full link.
export function linkFromInput(value) {
  const text = value.trim();
  if (!text) return "";
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(text)) return safeLink(`mailto:${text}`);
  // "localhost:3000" has a port, not a protocol. "tel:12345" is the exception.
  const hasPort = /^[\w.-]+:\d+(\/|$)/.test(text) && !/^tel:/i.test(text);
  const hasProtocol = /^[a-z][a-z\d+.-]*:/i.test(text) && !hasPort;
  return safeLink(hasProtocol ? text : `https://${text}`);
}

export const EMPTY_BODY = { type: "doc", content: [{ type: "paragraph" }] };

// Opens a note from before the editor: one paragraph per line.
export function bodyFromText(text) {
  if (!text) return EMPTY_BODY;
  return {
    type: "doc",
    content: text.split("\n").map((line) => ({
      type: "paragraph",
      ...(line && { content: [{ type: "text", text: line }] }),
    })),
  };
}

// The words in a body, one line per block, the number of characters typed,
// counted like the server does, and the number of photos and files.
export function measure(body) {
  const lines = [];
  let length = 0;
  let files = 0;
  (function read(node) {
    if (node.type === "image" || node.type === "file") files += 1;
    if (node.content?.some((n) => n.type === "text" || n.type === "hardBreak")) {
      lines.push(node.content.map((n) => n.text ?? "\n").join(""));
      for (const n of node.content) length += n.text?.length ?? 0;
    } else {
      node.content?.forEach(read);
    }
  })(body);
  return { text: lines.join("\n"), length, files };
}

const ATTRS = {
  codeBlock: ({ language }) => languageOf(language),
  heading: ({ level }) => level,
  orderedList: ({ start }) => start ?? 1,
  taskItem: ({ checked }) => Boolean(checked),
  image: ({ id, alt }) => `${id} ${alt ?? ""}`,
  file: ({ id }) => id,
};

function essence(node) {
  const marks = (node.marks ?? []).map((m) => (m.type === "link" ? `link ${safeLink(m.attrs?.href)}` : m.type));
  return [node.type, ATTRS[node.type]?.(node.attrs ?? {}), node.text, marks.sort(), (node.content ?? []).map(essence)];
}

// Whether two bodies say the same thing. The server drops settings it does not
// need, so a saved body is never identical to the one that was sent.
export const isSameBody = (a, b) => JSON.stringify(essence(a)) === JSON.stringify(essence(b));

// The same for a whole note as the server sends it.
export const isSameNote = (note, text) => note.title === text.title && note.body !== null && isSameBody(note.body, text.body);
