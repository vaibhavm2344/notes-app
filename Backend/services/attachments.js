import mongoose from "mongoose";
import { ApiError } from "../middleware/errors.js";
import Attachment from "../models/Attachment.js";
import AttachmentData from "../models/AttachmentData.js";
import Note from "../models/Note.js";
import NoteVersion from "../models/NoteVersion.js";
import { canOnAttachment, ownAttachments } from "../policy.js";
import { audit } from "./audit.js";
import { detectType, safeName } from "./fileType.js";

const ATTACHMENT_ID = /^[0-9a-f]{24}$/i;
export const FILE_MAX_MB = 10;
const MB = 1024 * 1024;
const GRACE_MS = 24 * 60 * 60 * 1000;

const toResponse = (file) => ({ id: file._id.toString(), name: file.name, type: file.type, size: file.size });

export async function addAttachment(user, { data, name }, quotaMb) {
  const kind = Buffer.isBuffer(data) ? detectType(data) : null;
  if (!kind) {
    throw new ApiError(400, "This kind of file is not supported. Use a photo, PDF, text, Word, Excel or PowerPoint file");
  }
  const [usage] = await Attachment.aggregate([
    { $match: ownAttachments(user) },
    { $group: { _id: null, size: { $sum: "$size" } } },
  ]);
  if ((usage?.size ?? 0) + data.length > quotaMb * MB) {
    throw new ApiError(400, `Your files would take more than ${quotaMb} MB. Delete some files first`);
  }
  const _id = new mongoose.Types.ObjectId();
  // The bytes go first. If the second step fails, clean-up removes them.
  await AttachmentData.create({ _id, data });
  const file = await Attachment.create({
    _id, userId: user.id, name: safeName(name, kind.extension), type: kind.type, size: data.length,
  });
  return toResponse(file);
}

// Same answer for a file that is not yours and one that does not exist.
export async function getAttachment(user, id) {
  if (!ATTACHMENT_ID.test(id)) throw new ApiError(400, "Invalid file ID");
  const file = await Attachment.findById(id);
  if (!file) throw new ApiError(404, "Not found");
  if (!canOnAttachment(user, "attachment:read", file)) {
    await audit(user.id, "attachment:read.denied", id);
    throw new ApiError(404, "Not found");
  }
  return file;
}

export async function getData(file) {
  const stored = await AttachmentData.findById(file._id).lean();
  if (!stored) throw new ApiError(404, "Not found");
  return stored.data.buffer;
}

// Checks files named in a note. Every one must belong to this person.
export async function checkAttachments(user, ids) {
  if (ids.length === 0) return;
  const found = await Attachment.countDocuments({ ...ownAttachments(user), _id: { $in: ids } });
  if (found !== ids.length) throw new ApiError(400, "A file in this note no longer exists. Remove it and add it again");
}

// Names to show on cards, by file ID. Photos have no name of their own there.
export async function fileNames(user, ids) {
  const wanted = ids.filter(Boolean);
  if (wanted.length === 0) return new Map();
  const files = await Attachment.find({ ...ownAttachments(user), _id: { $in: wanted } }, { name: 1, type: 1 }).lean();
  return new Map(files.map((f) => [String(f._id), f.type.startsWith("image/") ? "Photo" : f.name]));
}

// Starts or stops the countdown after a note's files changed.
export async function markUse(before, after) {
  const removed = before.map(String).filter((id) => !after.includes(id));
  if (after.length > 0) await Attachment.updateMany({ _id: { $in: after } }, { $set: { unusedSince: null } });
  if (removed.length > 0) await setUnused(removed);
}

// A file is in use while a note, or a kept version of one, shows it.
async function unusedOf(ids) {
  const filter = { attachmentIds: { $in: ids } };
  const used = await Promise.all([Note, NoteVersion].map((model) => model.distinct("attachmentIds", filter)));
  const inUse = new Set(used.flat().map(String));
  return ids.filter((id) => !inUse.has(String(id)));
}

async function setUnused(ids) {
  await Attachment.updateMany({ _id: { $in: await unusedOf(ids) }, unusedSince: null }, { $set: { unusedSince: new Date() } });
}

async function removeFiles(ids) {
  await AttachmentData.deleteMany({ _id: { $in: ids } });
  await Attachment.deleteMany({ _id: { $in: ids } });
}

// For notes that are gone for good: their files go at once, unless another
// note still shows them.
export async function removeUnused(ids) {
  if (ids.length > 0) await removeFiles(await unusedOf(ids));
}

export async function removeAllFiles(userId) {
  const files = await Attachment.find({ userId }, { _id: 1 }).lean();
  await removeFiles(files.map((f) => f._id));
}

const lookup = (model, localField, foreignField, as) => ({
  $lookup: { from: model.collection.name, localField, foreignField, as, pipeline: [{ $limit: 1 }, { $project: { _id: 1 } }] },
});

// Runs every hour. MongoDB empties the trash by itself and touches nothing
// else, so this looks for history and files that no note uses any more.
export async function cleanUp(now = Date.now()) {
  const lostVersions = await NoteVersion.aggregate([
    { $group: { _id: "$noteId" } },
    lookup(Note, "_id", "_id", "note"),
    { $match: { note: { $size: 0 } } },
  ]);
  if (lostVersions.length > 0) await NoteVersion.deleteMany({ noteId: { $in: lostVersions.map((v) => v._id) } });

  const orphans = await Attachment.aggregate([
    { $match: { unusedSince: null } },
    lookup(Note, "_id", "attachmentIds", "notes"),
    lookup(NoteVersion, "_id", "attachmentIds", "versions"),
    { $match: { notes: { $size: 0 }, versions: { $size: 0 } } },
    { $project: { _id: 1 } },
  ]);
  if (orphans.length > 0) await setUnused(orphans.map((f) => f._id));

  const old = await Attachment.find({ unusedSince: { $lt: new Date(now - GRACE_MS) } }, { _id: 1 }).lean();
  await removeUnused(old.map((f) => f._id));

  // Bytes whose record was never made. An ID holds the time it was created.
  const before = mongoose.Types.ObjectId.createFromTime(Math.floor((now - GRACE_MS) / 1000));
  const lost = await AttachmentData.aggregate([
    { $match: { _id: { $lt: before } } },
    { $project: { _id: 1 } },
    { $lookup: { from: Attachment.collection.name, localField: "_id", foreignField: "_id", as: "file" } },
    { $match: { file: { $size: 0 } } },
    { $project: { _id: 1 } },
  ]);
  if (lost.length > 0) await AttachmentData.deleteMany({ _id: { $in: lost.map((d) => d._id) } });
}
