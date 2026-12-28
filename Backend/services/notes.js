import { ApiError } from "../middleware/errors.js";
import { COLORS } from "../models/colors.js";
import Note, { CONTENT_MAX, TITLE_MAX } from "../models/Note.js";
import { canOnNote, visibleNotes } from "../policy.js";
import { audit } from "./audit.js";
import { readLabelIds } from "./labels.js";

const NOTE_ID = /^[0-9a-f]{24}$/i;
export const PAGE_MAX = 100;
const PAGE_DEFAULT = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

// Every note is in exactly one of these. `null` also matches a missing field.
const VIEWS = {
  active: { trashedAt: null, archivedAt: null },
  archive: { trashedAt: null, archivedAt: { $ne: null } },
  trash: { trashedAt: { $ne: null } },
};

export function toResponse(note) {
  return {
    id: note._id.toString(),
    title: note.title,
    content: note.content,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
    revision: note.__v ?? 0,
    pinned: note.pinned,
    color: note.color,
    label_ids: note.labelIds.map(String),
    archived: note.archivedAt !== null,
    trashed_at: note.trashedAt,
    purge_at: note.purgeAt,
  };
}

// Picks out only the fields a user may set. Anything else in the body, such as
// userId, is ignored.
function readFields(body) {
  const { title = "", content = "" } = body || {};
  if (typeof title !== "string" || typeof content !== "string") {
    throw new ApiError(400, "Title and content must be text");
  }
  if (!title.trim() && !content.trim()) throw new ApiError(400, "Note is empty");
  if (title.length > TITLE_MAX) {
    throw new ApiError(400, `Title is longer than ${TITLE_MAX} characters`);
  }
  if (content.length > CONTENT_MAX) {
    throw new ApiError(400, `Note is longer than ${CONTENT_MAX} characters`);
  }
  return { title, content };
}

// Loads a note and checks permission. A note the person cannot read gives the
// same answer as one that does not exist, so IDs cannot be probed.
async function getNoteFor(user, action, id) {
  if (!NOTE_ID.test(id)) throw new ApiError(400, "Invalid note ID");
  const note = await Note.findById(id);
  if (!note) throw new ApiError(404, "Not found");
  if (!canOnNote(user, action, note)) {
    await audit(user.id, `${action}.denied`, id);
    throw canOnNote(user, "note:read", note)
      ? new ApiError(403, "You cannot change this note")
      : new ApiError(404, "Not found");
  }
  return note;
}

function refuseIfTrashed(note) {
  if (note.trashedAt) throw new ApiError(400, "Note is in the trash. Restore it first");
}

// A cursor marks the last note sent. It holds that note's date and ID, so
// paging stays correct while notes are added or removed.
const writeCursor = (note) =>
  Buffer.from(`${note.createdAt.getTime()}_${note._id}`).toString("base64url");

function readCursor(value) {
  const match = /^(\d{1,15})_([0-9a-f]{24})$/.exec(Buffer.from(String(value), "base64url").toString());
  if (!match) throw new ApiError(400, "Invalid cursor");
  const date = new Date(Number(match[1]));
  return { $or: [{ createdAt: { $lt: date } }, { createdAt: date, _id: { $lt: match[2] } }] };
}

function readLimit(value) {
  if (value === undefined) return PAGE_DEFAULT;
  if (!/^\d{1,3}$/.test(value) || value < 1 || value > PAGE_MAX) {
    throw new ApiError(400, `Limit must be between 1 and ${PAGE_MAX}`);
  }
  return Number(value);
}

export async function listNotes(user, { limit, cursor, view = "active" } = {}) {
  if (typeof view !== "string" || !Object.hasOwn(VIEWS, view)) {
    throw new ApiError(400, "View must be active, archive or trash");
  }
  const size = readLimit(limit);
  const filter = { ...visibleNotes(user), ...VIEWS[view], ...(cursor !== undefined && readCursor(cursor)) };
  // One extra note shows whether there is another page.
  const found = await Note.find(filter).sort({ createdAt: -1, _id: -1 }).limit(size + 1);
  const page = found.slice(0, size);
  return {
    notes: page.map(toResponse),
    nextCursor: found.length > size ? writeCursor(page.at(-1)) : null,
  };
}

export async function createNote(user, body) {
  const fields = readFields(body);
  const labelIds = await readLabelIds(user, body.labelIds ?? []);
  const note = await Note.create({ ...fields, labelIds, userId: user.id });
  return toResponse(note);
}

// Replaces a note's title and content. `revision` is the one the client
// loaded; if the note has changed since, nothing is overwritten.
export async function updateNote(user, id, body) {
  const note = await getNoteFor(user, "note:update", id);
  refuseIfTrashed(note);
  const fields = readFields(body);
  const { revision } = body;
  if (!Number.isInteger(revision) || revision < 0) throw new ApiError(400, "Revision is required");

  const updated = await Note.findOneAndUpdate(
    // A note stored without a revision counts as revision 0.
    { _id: note._id, userId: note.userId, trashedAt: null, __v: revision === 0 ? { $in: [0, null] } : revision },
    { $set: fields, $inc: { __v: 1 } },
    { returnDocument: "after" }
  );
  if (updated) return toResponse(updated);

  const current = await Note.findById(id);
  if (!current) throw new ApiError(404, "Not found");
  refuseIfTrashed(current);
  throw new ApiError(409, "Note has changed", { note: toResponse(current) });
}

// Changes where a note belongs, not what it says. The revision and the edited
// date stay the same, so this never conflicts with someone typing.
const organize = (note, change, filter = {}) =>
  Note.findOneAndUpdate({ _id: note._id, userId: note.userId, ...filter }, { $set: change }, {
    returnDocument: "after",
    timestamps: false,
  });

export async function organizeNote(user, id, body) {
  const note = await getNoteFor(user, "note:organize", id);
  refuseIfTrashed(note);

  const { pinned, archived, color, labelIds } = body || {};
  const change = {};
  for (const [name, value] of Object.entries({ pinned, archived })) {
    if (value !== undefined && typeof value !== "boolean") {
      throw new ApiError(400, `${name} must be true or false`);
    }
  }
  if (pinned && archived) throw new ApiError(400, "An archived note cannot be pinned");
  // Pinning brings a note out of the archive, and archiving unpins it.
  if (pinned !== undefined) Object.assign(change, { pinned }, pinned && { archivedAt: null });
  if (archived !== undefined) {
    Object.assign(change, archived ? { archivedAt: note.archivedAt ?? new Date(), pinned: false } : { archivedAt: null });
  }
  if (color !== undefined) {
    if (!COLORS.includes(color)) throw new ApiError(400, "Unknown color");
    change.color = color;
  }
  if (labelIds !== undefined) change.labelIds = await readLabelIds(user, labelIds);
  if (Object.keys(change).length === 0) throw new ApiError(400, "Nothing to change");

  const updated = await organize(note, change, { trashedAt: null });
  if (!updated) throw new ApiError(404, "Not found");
  return toResponse(updated);
}

export async function trashNote(user, id, trashDays) {
  const note = await getNoteFor(user, "note:trash", id);
  if (note.trashedAt) return toResponse(note); // Keeps the original deadline.
  const now = Date.now();
  const updated = await organize(note, {
    trashedAt: new Date(now),
    purgeAt: new Date(now + trashDays * DAY_MS),
  });
  if (!updated) throw new ApiError(404, "Not found");
  return toResponse(updated);
}

// Puts a note back where it was, pinned or archived as before.
export async function restoreNote(user, id) {
  const note = await getNoteFor(user, "note:trash", id);
  const updated = await organize(note, { trashedAt: null, purgeAt: null });
  if (!updated) throw new ApiError(404, "Not found");
  return toResponse(updated);
}

// Only from the trash, so one wrong request can never destroy a note.
export async function deleteNote(user, id) {
  const note = await getNoteFor(user, "note:delete", id);
  const { deletedCount } = await Note.deleteOne({
    _id: note._id,
    userId: note.userId,
    trashedAt: { $ne: null },
  });
  if (deletedCount === 0) throw new ApiError(400, "Move the note to the trash first");
  await audit(user.id, "note.deleted", id);
}

export async function emptyTrash(user) {
  const { deletedCount } = await Note.deleteMany({ ...visibleNotes(user), ...VIEWS.trash });
  if (deletedCount > 0) await audit(user.id, "trash.emptied", user.id);
  return { deleted: deletedCount };
}
