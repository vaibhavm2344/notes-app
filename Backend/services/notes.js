import { ApiError } from "../middleware/errors.js";
import { COLORS } from "../models/colors.js";
import Note, { CONTENT_MAX, TITLE_MAX } from "../models/Note.js";
import { canOnNote, visibleNotes } from "../policy.js";
import { checkAttachments, fileNames, markUse, removeUnused } from "./attachments.js";
import { audit } from "./audit.js";
import { readFolderId } from "./folders.js";
import { readLabelIds } from "./labels.js";
import { PREVIEW_MAX, readListQuery } from "./listing.js";
import { cleanBody, countTasks, startOf } from "./richText.js";
import { dropVersions, findVersion, isDue, keepVersion, listVersions, textOf } from "./versions.js";

const NOTE_ID = /^[0-9a-f]{24}$/i;
const CLIENT_KEY = /^[0-9a-f-]{36}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const PINNED_MAX = 50;
const DUPLICATE_KEY = 11000;

const toChecklist = ({ done, total }) => (total > 0 ? { done, total } : null);

// What a card shows. Notes from the list are plain records, so fields that
// older notes lack need their defaults here.
const toSummary = (note) => ({
  id: note._id.toString(),
  title: note.title,
  preview: note.preview ?? note.content.slice(0, PREVIEW_MAX),
  // Notes formatted before previews were stored get theirs made here.
  preview_body: note.previewBody ?? (note.body ? startOf(note.body) : null),
  cover_id: note.coverId?.toString() ?? null,
  file_count: note.attachmentIds?.length ?? 0,
  file_name: note.fileName ?? null,
  checklist: toChecklist(note.checklist ?? countTasks(note.body)),
  // Only in search results: where the word was found, if not near the start.
  ...(note.match && { match: note.match }),
  created_at: note.createdAt,
  updated_at: note.updatedAt,
  revision: note.__v ?? 0,
  pinned: note.pinned ?? false,
  color: note.color ?? "none",
  label_ids: (note.labelIds ?? []).map(String),
  folder_id: note.folderId?.toString() ?? null,
  archived: Boolean(note.archivedAt),
  trashed_at: note.trashedAt ?? null,
  purge_at: note.purgeAt ?? null,
});

// The same name as in the list, read from the full text.
function fileNameIn(node, coverId) {
  if (node?.type === "file") return node.attrs.name;
  if (node?.type === "image" && node.attrs.id !== coverId) return "Photo";
  for (const child of node?.content ?? []) {
    const name = fileNameIn(child, coverId);
    if (name) return name;
  }
  return null;
}

const toResponse = (note) => ({ ...toSummary(note), file_name: fileNameIn(note.body, String(note.coverId)), content: note.content, body: note.body });

// Picks out only the fields a user may set. Anything else, such as userId, is
// ignored. Takes formatted text as `body`, or plain text as `content`.
function readFields(input) {
  const { title = "", content = "", body } = input || {};
  if (typeof title !== "string" || typeof content !== "string") {
    throw new ApiError(400, "Title and content must be text");
  }
  const text = body ? cleanBody(body) : { body: null, text: content, length: content.length, files: [], cover: null, preview: null };
  if (!title.trim() && !text.text.trim()) throw new ApiError(400, "Note is empty");
  if (title.length > TITLE_MAX) {
    throw new ApiError(400, `Title is longer than ${TITLE_MAX} characters`);
  }
  if (text.length > CONTENT_MAX) {
    throw new ApiError(400, `Note is longer than ${CONTENT_MAX} characters`);
  }
  return {
    title,
    content: text.text,
    body: text.body,
    previewBody: text.preview,
    coverId: text.cover,
    attachmentIds: text.files,
    checklist: countTasks(text.body),
  };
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

// The file that a card names: the first one, other than the photo it shows.
const firstFile = (note) => (note.attachmentIds ?? []).map(String).find((id) => id !== String(note.coverId)) ?? null;

export async function listNotes(user, params) {
  const { filter, size, isFirstPage, pinned, page, cursorFor } = await readListQuery(user, params);
  const [found, pinnedNotes, total] = await Promise.all([
    Note.aggregate(page),
    isFirstPage && pinned ? Note.aggregate(pinned) : [],
    isFirstPage ? Note.countDocuments(filter) : null,
  ]);
  const shown = found.slice(0, size);
  const listed = [...pinnedNotes, ...shown];
  const names = await fileNames(user, listed.map(firstFile));
  return {
    notes: listed.map((note) => toSummary({ ...note, fileName: names.get(firstFile(note)) })),
    nextCursor: found.length > size ? cursorFor(shown.at(-1)) : null,
    total,
  };
}

export async function getNote(user, id) {
  return toResponse(await getNoteFor(user, "note:read", id));
}

// `clientKey` makes a repeat safe: if the first answer got lost on the way, the
// same note comes back, marked `repeated`, and no second one is added.
export async function createNote(user, input) {
  const fields = readFields(input);
  const { labelIds = [], folderId = null, clientKey } = input;
  if (clientKey !== undefined && !(typeof clientKey === "string" && CLIENT_KEY.test(clientKey))) {
    throw new ApiError(400, "Invalid client key");
  }
  const labels = await readLabelIds(user, labelIds);
  const folder = await readFolderId(user, folderId);
  await checkAttachments(user, fields.attachmentIds);
  try {
    const note = await Note.create({ ...fields, labelIds: labels, folderId: folder, clientKey, userId: user.id });
    await markUse([], fields.attachmentIds);
    return toResponse(note);
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    const existing = await Note.findOne({ ...visibleNotes(user), clientKey });
    if (!existing) throw err;
    return { ...toResponse(existing), repeated: true };
  }
}

function readRevision(body) {
  const revision = body?.revision;
  if (!Number.isInteger(revision) || revision < 0) throw new ApiError(400, "Revision is required");
  return revision;
}

// Writes new text over a note. `revision` is the one the client loaded; if the
// note has changed since, nothing is overwritten.
async function writeText(user, note, fields, revision, { mustKeep = false } = {}) {
  refuseIfTrashed(note);
  await checkAttachments(user, fields.attachmentIds);

  let dropped = [];
  const keeps = (note.__v ?? 0) === revision && (mustKeep || isDue(note));
  if (keeps) dropped = await keepVersion(note);

  const updated = await Note.findOneAndUpdate(
    // A note stored without a revision counts as revision 0.
    { _id: note._id, userId: note.userId, trashedAt: null, __v: revision === 0 ? { $in: [0, null] } : revision },
    { $set: { ...fields, editedBy: user.id, ...(keeps && { versionedAt: new Date() }) }, $inc: { __v: 1 } },
    { returnDocument: "after" }
  );
  if (updated) {
    await markUse([...note.attachmentIds, ...dropped], fields.attachmentIds.map(String));
    return toResponse(updated);
  }

  const current = await Note.findById(note._id);
  if (!current) throw new ApiError(404, "Not found");
  refuseIfTrashed(current);
  throw new ApiError(409, "Note has changed", { note: toResponse(current) });
}

// `keepCurrent` always puts the present text in the history first. It is sent
// when someone chooses to save over a version from another device.
export async function updateNote(user, id, body) {
  const note = await getNoteFor(user, "note:update", id);
  return writeText(user, note, readFields(body), readRevision(body), { mustKeep: body.keepCurrent === true });
}

const versionSummary = (version) => ({
  revision: version.revision,
  title: version.title,
  preview: version.content.slice(0, PREVIEW_MAX),
  saved_at: version.savedAt,
  author_id: version.authorId,
});

export async function getVersions(user, id) {
  const note = await getNoteFor(user, "note:read", id);
  return (await listVersions(note._id)).map(versionSummary);
}

async function findVersionFor(user, action, id, revision) {
  const note = await getNoteFor(user, action, id);
  if (!/^\d{1,9}$/.test(revision)) throw new ApiError(400, "Invalid revision");
  const version = await findVersion(note._id, Number(revision));
  if (!version) throw new ApiError(404, "Not found");
  return { note, version };
}

export async function getVersion(user, id, revision) {
  const { version } = await findVersionFor(user, "note:read", id, revision);
  return { ...versionSummary(version), content: version.content, body: version.body };
}

// Puts old text back as a new change. The present text goes into the history,
// so restoring can itself be undone.
export async function restoreVersion(user, id, revision, body) {
  const { note, version } = await findVersionFor(user, "note:update", id, revision);
  return writeText(user, note, { ...textOf(version), checklist: countTasks(version.body) }, readRevision(body), { mustKeep: true });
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

  const { pinned, archived, color, labelIds, folderId } = body || {};
  const change = {};
  for (const [name, value] of Object.entries({ pinned, archived })) {
    if (value !== undefined && typeof value !== "boolean") {
      throw new ApiError(400, `${name} must be true or false`);
    }
  }
  if (pinned && archived) throw new ApiError(400, "An archived note cannot be pinned");
  // Pinning brings a note out of the archive, and archiving unpins it.
  if (pinned && !note.pinned && (await Note.countDocuments({ ...visibleNotes(user), pinned: true, trashedAt: null })) >= PINNED_MAX) {
    throw new ApiError(400, `You can pin up to ${PINNED_MAX} notes`);
  }
  if (pinned !== undefined) Object.assign(change, { pinned }, pinned && { archivedAt: null });
  if (archived !== undefined) {
    Object.assign(change, archived ? { archivedAt: note.archivedAt ?? new Date(), pinned: false } : { archivedAt: null });
  }
  if (color !== undefined) {
    if (!COLORS.includes(color)) throw new ApiError(400, "Unknown color");
    change.color = color;
  }
  if (labelIds !== undefined) change.labelIds = await readLabelIds(user, labelIds);
  if (folderId !== undefined) change.folderId = await readFolderId(user, folderId);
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
  await removeUnused([...note.attachmentIds, ...(await dropVersions([note._id]))]);
  await audit(user.id, "note.deleted", id);
}

export async function emptyTrash(user) {
  const filter = { ...visibleNotes(user), trashedAt: { $ne: null } };
  const [ids, files] = await Promise.all([Note.distinct("_id", filter), Note.distinct("attachmentIds", filter)]);
  const { deletedCount } = await Note.deleteMany({ ...filter, _id: { $in: ids } });
  // A note restored at this very moment is still there, and keeps its history.
  const left = new Set((await Note.distinct("_id", { _id: { $in: ids } })).map(String));
  await removeUnused([...files, ...(await dropVersions(ids.filter((id) => !left.has(String(id)))))]);
  if (deletedCount > 0) await audit(user.id, "trash.emptied", user.id);
  return { deleted: deletedCount };
}
