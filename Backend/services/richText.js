import { languageOf } from "./languages.js";
import { ApiError } from "../middleware/errors.js";

// Formatted text arrives as a tree of nodes, never as HTML. This rebuilds the
// tree from an allowed list, so nothing unknown can reach the database.
// The frontend's editor must allow the same things (Frontend/src/editor).

const DEPTH_MAX = 30;
const NODES_MAX = 20_000;
const HREF_MAX = 2_000;
const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

const BLOCKS = ["paragraph", "heading", "bulletList", "orderedList", "taskList", "blockquote", "codeBlock", "horizontalRule", "image", "file"];
const INLINE = ["text", "hardBreak"];

// `children`: what a node may hold. `needs`: it cannot be empty. `first`: what
// its first child must be. `attrs`: reads the only settings that are kept.
const NODES = {
  doc: { children: BLOCKS, needs: true },
  paragraph: { children: INLINE },
  heading: { children: INLINE, attrs: ({ level }) => ({ level: oneOf(level, [1, 2, 3]) }) },
  bulletList: { children: ["listItem"], needs: true },
  orderedList: { children: ["listItem"], needs: true, attrs: ({ start = 1 }) => ({ start: integer(start) }) },
  listItem: { children: BLOCKS, needs: true, first: "paragraph" },
  taskList: { children: ["taskItem"], needs: true },
  taskItem: { children: BLOCKS, needs: true, first: "paragraph", attrs: ({ checked = false }) => ({ checked: oneOf(checked, [true, false]) }) },
  blockquote: { children: BLOCKS, needs: true },
  // A language that is not known is left out, not refused: it often comes with
  // pasted code, and only decides the colors.
  codeBlock: {
    children: ["text"],
    noMarks: true,
    attrs({ language }) {
      const known = languageOf(language);
      return known ? { language: known } : undefined;
    },
  },
  horizontalRule: { children: [] },
  // Uploaded files, named by their ID. Addresses of other sites cannot be used.
  image: { children: [], attrs: ({ id, alt }) => ({ id: fileId(id), alt: label(alt, 300) }) },
  file: { children: [], attrs: ({ id, name, size }) => ({ id: fileId(id), name: label(name, 120), size: integer(size, 1e9) }) },
  hardBreak: { children: [] },
};

const MARKS = new Set(["bold", "italic", "underline", "strike", "code", "link"]);

export const SUPPORTED = { nodes: [...Object.keys(NODES), "text"], marks: [...MARKS] };

const refuse = () => {
  throw new ApiError(400, "Note has formatting that is not supported");
};
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const oneOf = (value, allowed) => (allowed.includes(value) ? value : refuse());
const integer = (value, max = 1_000_000) => (Number.isInteger(value) && value >= 0 && value <= max ? value : refuse());
const label = (value, max) => (typeof (value ??= "") === "string" ? value.slice(0, max) : refuse());
const fileId = (value) => (typeof value === "string" && /^[0-9a-f]{24}$/i.test(value) ? value.toLowerCase() : refuse());

function cleanLink(href) {
  if (typeof href !== "string" || href.length > HREF_MAX) refuse();
  let url;
  try {
    url = new URL(href);
  } catch {
    refuse();
  }
  // Keeps the parsed form: it has none of the tricks, such as tabs inside
  // "java script:", that browsers ignore when following a link.
  return LINK_PROTOCOLS.has(url.protocol) ? url.href : refuse();
}

function cleanMarks(marks) {
  if (!Array.isArray(marks)) refuse();
  const seen = new Set();
  return marks.map((mark) => {
    if (!isObject(mark) || !MARKS.has(mark.type) || seen.has(mark.type)) refuse();
    seen.add(mark.type);
    return mark.type === "link" ? { type: "link", attrs: { href: cleanLink(mark.attrs?.href) } } : { type: mark.type };
  });
}

export function cleanBody(input) {
  let count = 0;
  let length = 0;
  const files = new Set();
  let cover = null;

  function clean(node, depth, noMarks) {
    count += 1;
    if (!isObject(node) || typeof node.type !== "string" || depth > DEPTH_MAX || count > NODES_MAX) refuse();

    if (node.type === "text") {
      if (typeof node.text !== "string" || node.text === "") refuse();
      length += node.text.length;
      const marks = node.marks === undefined ? [] : cleanMarks(node.marks);
      if (marks.length > 0 && noMarks) refuse();
      return { type: "text", ...(marks.length > 0 && { marks }), text: node.text };
    }

    if (!Object.hasOwn(NODES, node.type)) refuse();
    const rule = NODES[node.type];
    const content = node.content ?? [];
    if (!Array.isArray(content) || (rule.needs && content.length === 0)) refuse();
    if (node.attrs !== undefined && !isObject(node.attrs)) refuse();
    if (rule.first && content[0]?.type !== rule.first) refuse();

    const children = content.map((child) => {
      if (!rule.children.includes(child?.type)) refuse();
      return clean(child, depth + 1, rule.noMarks);
    });
    const attrs = rule.attrs?.(node.attrs ?? {});
    if (node.type === "image" || node.type === "file") files.add(attrs.id);
    if (node.type === "image") cover ??= attrs.id;
    return {
      type: node.type,
      ...(attrs && { attrs }),
      ...(children.length > 0 && { content: children }),
    };
  }

  if (!isObject(input) || input.type !== "doc") refuse();
  const body = clean(input, 0, false);
  return { body, length, text: toPlainText(body), files: [...files], cover, preview: startOf(body) };
}

// The same text without formatting, for search and previews.
function toPlainText(node) {
  const inline = (nodes = []) => nodes.map((n) => (n.type === "hardBreak" ? "\n" : n.text)).join("");
  const blocks = (nodes = []) => nodes.map(block).join("\n");
  const item = (mark, node) => `${mark} ${blocks(node.content).replaceAll("\n", "\n   ")}`;

  function block(node) {
    switch (node.type) {
      case "bulletList":
        return node.content.map((n) => item("•", n)).join("\n");
      case "orderedList":
        return node.content.map((n, i) => item(`${node.attrs.start + i}.`, n)).join("\n");
      case "taskList":
        return node.content.map((n) => item(n.attrs.checked ? "☑" : "☐", n)).join("\n");
      case "blockquote":
        return blocks(node.content);
      case "horizontalRule":
        return "———";
      case "image":
        return node.attrs.alt ? `[Photo: ${node.attrs.alt}]` : "[Photo]";
      case "file":
        return `[File: ${node.attrs.name}]`;
      default:
        return inline(node.content);
    }
  }
  return blocks(node.content);
}

const PREVIEW_CHARS = 400;
const PREVIEW_BLOCKS = 12;

// The first few lines with their formatting, for cards. Photos are left out,
// because a card shows the first one by itself.
export function startOf(body) {
  let chars = PREVIEW_CHARS;
  let blocks = PREVIEW_BLOCKS;

  function cut(node) {
    if (chars <= 0 || blocks <= 0 || node.type === "image") return null;
    if (node.type === "text") {
      const text = [...node.text].slice(0, chars).join("");
      chars -= text.length;
      return { ...node, text };
    }
    if (["paragraph", "heading", "codeBlock", "horizontalRule", "file"].includes(node.type)) blocks -= 1;
    if (!node.content) return node;
    const content = node.content.map(cut).filter(Boolean);
    // A list or quote with nothing left in it would show as an empty mark.
    if (content.length === 0) return null;
    return { ...node, content };
  }
  return cut(body);
}

// How many checklist items a body has, and how many are ticked.
export function countTasks(body) {
  const count = { done: 0, total: 0 };
  (function read(node) {
    if (node?.type === "taskItem") {
      count.total += 1;
      if (node.attrs?.checked) count.done += 1;
    }
    node?.content?.forEach(read);
  })(body);
  return count;
}
