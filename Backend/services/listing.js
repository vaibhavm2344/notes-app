import mongoose from "mongoose";
import { ApiError } from "../middleware/errors.js";
import Label from "../models/Label.js";
import { ownLabels, visibleNotes } from "../policy.js";
import { folderWithInside, foldersNamed } from "./folders.js";

// Turns the address parameters of GET /api/notes into database queries.

export const PAGE_MAX = 100;
const PAGE_DEFAULT = 50;
export const PREVIEW_MAX = 600;
const QUERY_MAX = 200;
const WORDS_MAX = 10;
const LABELS_MAX = 20;
const MATCH_LENGTH = 200;
const HEX_ID = /^[0-9a-f]{24}$/i;

const toId = (text) => new mongoose.Types.ObjectId(text);

// `null` also matches a missing field, as in notes made before Phase 4.
const VIEWS = {
  active: { trashedAt: null, archivedAt: null },
  archive: { trashedAt: null, archivedAt: { $ne: null } },
  all: { trashedAt: null },
  trash: { trashedAt: { $ne: null } },
};

const byDate = (field, direction) => ({
  sort: { [field]: direction, _id: direction },
  key: (note) => note[field].getTime(),
  after(value, id) {
    if (!Number.isInteger(value) || Math.abs(value) > 8.64e15) badCursor();
    const date = new Date(value);
    const op = direction === 1 ? "$gt" : "$lt";
    return { $or: [{ [field]: { [op]: date } }, { [field]: date, _id: { [op]: id } }] };
  },
});

const SORTS = {
  newest: byDate("createdAt", -1),
  oldest: byDate("createdAt", 1),
  edited: byDate("updatedAt", -1),
  // Ignores capitals and puts untitled notes last. The keys are worked out on
  // the spot, because a language-aware sort would also loosen the owner check.
  title: {
    compute: [
      { $set: { titleKey: { $toLower: { $trim: { input: "$title" } } } } },
      { $set: { untitled: { $cond: [{ $eq: ["$titleKey", ""] }, 1, 0] } } },
    ],
    sort: { untitled: 1, titleKey: 1, _id: 1 },
    key: (note) => note.titleKey,
    after(value, id) {
      if (typeof value !== "string") badCursor();
      const untitled = value === "" ? 1 : 0;
      return {
        $or: [
          { untitled: { $gt: untitled } },
          { untitled, titleKey: { $gt: value } },
          { untitled, titleKey: value, _id: { $gt: id } },
        ],
      };
    },
  },
};

function badCursor() {
  throw new ApiError(400, "Invalid cursor");
}

// Every parameter must be one plain value; lists and nested ones are refused.
function readText(params, name) {
  const value = params[name];
  if (value === undefined || typeof value === "string") return value;
  throw new ApiError(400, `${name} must be a single value`);
}

function readChoice(params, name, choices, fallback) {
  const value = readText(params, name) ?? fallback;
  if (!Object.hasOwn(choices, value)) {
    throw new ApiError(400, `${name} must be one of: ${Object.keys(choices).join(", ")}`);
  }
  return value;
}

function readLimit(params) {
  const value = readText(params, "limit");
  if (value === undefined) return PAGE_DEFAULT;
  if (!/^\d{1,3}$/.test(value) || value < 1 || value > PAGE_MAX) {
    throw new ApiError(400, `limit must be between 1 and ${PAGE_MAX}`);
  }
  return Number(value);
}

const DATE_FIELDS = { created: "createdAt", edited: "updatedAt" };

function readDates(params) {
  const field = DATE_FIELDS[readChoice(params, "by", DATE_FIELDS, "created")];
  const range = {};
  for (const [name, op] of [["from", "$gte"], ["to", "$lt"]]) {
    const value = readText(params, name);
    if (value === undefined) continue;
    const date = new Date(value);
    if (!/^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:\d\d)$/.test(value) || Number.isNaN(date.getTime())) {
      throw new ApiError(400, `${name} must be a date and time with a time zone`);
    }
    range[op] = date;
  }
  return Object.keys(range).length > 0 ? { [field]: range } : {};
}

// One label ID, or several with commas between them. A note must have them all.
function readLabels(params) {
  const value = readText(params, "label");
  if (value === undefined) return {};
  const ids = value.split(",");
  if (ids.length > LABELS_MAX || !ids.every((id) => HEX_ID.test(id))) throw new ApiError(400, "Invalid label ID");
  return { labelIds: { $all: ids.map(toId) } };
}

function readPinned(params) {
  return readChoice(params, "pinned", { true: true, any: true }, "any") === "true" ? { pinned: true } : {};
}

// What a note must contain. The second checklist rule finds notes from before
// `checklist` was stored.
const CONTENTS = {
  checklist: { $or: [{ "checklist.total": { $gt: 0 } }, { checklist: null, "body.content.type": "taskList" }] },
  photo: { coverId: { $ne: null } },
  code: { "body.content.type": "codeBlock" },
  file: { "attachmentIds.0": { $exists: true } },
};

function readContents(params) {
  const value = readText(params, "has");
  if (value === undefined) return [];
  return value.split(",").slice(0, 10).map((name) => {
    if (!Object.hasOwn(CONTENTS, name)) throw new ApiError(400, `has must be made of: ${Object.keys(CONTENTS).join(", ")}`);
    return CONTENTS[name];
  });
}

async function readFolder(user, params) {
  const value = readText(params, "folder");
  if (value === undefined) return {};
  if (!HEX_ID.test(value)) throw new ApiError(400, "Invalid folder ID");
  const ids = await folderWithInside(user, value.toLowerCase());
  return { folderId: { $in: ids.map(toId) } };
}

// Every word must appear in the title, the text, or the name of a label or
// folder.
async function readSearch(user, params) {
  const query = (readText(params, "q") ?? "").trim();
  if (query.length > QUERY_MAX) throw new ApiError(400, `Search is longer than ${QUERY_MAX} characters`);
  const words = [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))].slice(0, WORDS_MAX);
  if (words.length === 0) return { conditions: [], words };

  const [labels, folders] = await Promise.all([Label.find(ownLabels(user), { nameKey: 1 }).lean(), foldersNamed(user, words)]);
  return {
    words,
    conditions: words.map((word, i) => {
      // Escaped, so it is looked for as typed and cannot act as a pattern.
      const text = { $regex: word.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&"), $options: "i" };
      const named = labels.filter((l) => l.nameKey.includes(word)).map((l) => l._id);
      return { $or: [{ title: text }, { content: text }, ...(named.length > 0 ? [{ labelIds: { $in: named } }] : []), ...(folders[i].length > 0 ? [{ folderId: { $in: folders[i].map(toId) } }] : [])] };
    }),
  };
}

const writeCursor = (sort, note) =>
  Buffer.from(JSON.stringify([sort, SORTS[sort].key(note), note._id])).toString("base64url");

function readCursor(sort, value) {
  let parts;
  try {
    parts = JSON.parse(Buffer.from(value, "base64url").toString());
  } catch {
    badCursor();
  }
  // A cursor only makes sense in the order it was made for.
  if (!Array.isArray(parts) || parts[0] !== sort || typeof parts[2] !== "string" || !HEX_ID.test(parts[2])) badCursor();
  return SORTS[sort].after(parts[1], toId(parts[2]));
}

// The text around the first word that is found, if it is too far down for the
// card to show it. `$literal` keeps a word such as "$title" from being read as
// the name of a field.
function matchFor(words) {
  if (words.length === 0) return {};
  const places = words.map((word) => ({ $indexOfCP: [{ $toLower: "$content" }, { $literal: word }] }));
  return {
    match: {
      $let: {
        vars: { at: { $max: places } },
        in: { $cond: [{ $gt: ["$$at", 100] }, { $substrCP: ["$content", { $subtract: ["$$at", 40] }, MATCH_LENGTH] }, null] },
      },
    },
  };
}

// Only what a card shows. The full text is loaded when a note is opened.
const SUMMARY = {
  title: 1, createdAt: 1, updatedAt: 1, __v: 1, pinned: 1, color: 1, labelIds: 1, folderId: 1,
  archivedAt: 1, trashedAt: 1, purgeAt: 1, titleKey: 1, previewBody: 1, coverId: 1, attachmentIds: 1, checklist: 1,
  // Only for notes from before previews and checklist counts were stored.
  body: { $cond: [{ $and: [{ $ifNull: ["$previewBody", false] }, { $ifNull: ["$checklist", false] }] }, null, "$body"] },
  preview: { $substrCP: ["$content", 0, PREVIEW_MAX] },
};

export async function readListQuery(user, params) {
  const view = readChoice(params, "view", VIEWS, "active");
  const sort = readChoice(params, "sort", SORTS, "newest");
  const cursor = readText(params, "cursor");
  const size = readLimit(params);
  const { conditions, words } = await readSearch(user, params);
  const required = [...conditions, ...readContents(params)];
  const filter = {
    ...visibleNotes(user),
    ...VIEWS[view],
    ...readLabels(params),
    ...readPinned(params),
    ...(await readFolder(user, params)),
    ...readDates(params),
    ...(required.length > 0 && { $and: required }),
  };
  const summary = { ...SUMMARY, ...matchFor(words) };

  const { compute = [], sort: order } = SORTS[sort];
  const after = cursor === undefined ? [] : [{ $match: readCursor(sort, cursor) }];
  // Pinned notes come whole with the first page, so the pages leave them out.
  // With only pinned notes asked for, there is nothing to split.
  const splitsPinned = view === "active" && !filter.pinned;
  const rest = splitsPinned ? { ...filter, pinned: { $ne: true } } : filter;

  return {
    filter,
    size,
    isFirstPage: cursor === undefined,
    pinned: splitsPinned && [{ $match: { ...filter, pinned: true } }, { $sort: { _id: -1 } }, { $project: summary }],
    // One extra note shows whether there is another page.
    page: [{ $match: rest }, ...compute, ...after, { $sort: order }, { $limit: size + 1 }, { $project: summary }],
    cursorFor: (note) => writeCursor(sort, note),
  };
}
