import NoteVersion from "../models/NoteVersion.js";

// While someone types, a note is saved every second or so. Keeping each of
// those would bury the useful ones, so one is kept per stretch of editing.
const GAP_MS = 10 * 60 * 1000;
export const VERSIONS_MAX = 50;
const DUPLICATE_KEY = 11000;

const TEXT_FIELDS = ["title", "content", "body", "previewBody", "coverId", "attachmentIds"];
export const textOf = (record) => Object.fromEntries(TEXT_FIELDS.map((name) => [name, record[name]]));

// Whether enough time has passed to keep the text that is about to change.
export const isDue = (note, now = Date.now()) => now - (note.versionedAt ?? note.createdAt).getTime() > GAP_MS;

// Keeps the note's present text. Call it before the change is written.
export async function keepVersion(note) {
  try {
    await NoteVersion.create({
      ...textOf(note),
      noteId: note._id,
      revision: note.__v ?? 0,
      authorId: note.editedBy ?? note.userId,
      savedAt: note.updatedAt,
    });
  } catch (err) {
    // Two saves at once: the same text is already kept.
    if (err.code !== DUPLICATE_KEY) throw err;
  }
  const extra = await NoteVersion.find({ noteId: note._id }, { _id: 1, attachmentIds: 1 })
    .sort({ revision: -1 })
    .skip(VERSIONS_MAX)
    .lean();
  if (extra.length > 0) await NoteVersion.deleteMany({ _id: { $in: extra.map((v) => v._id) } });
  return extra.flatMap((v) => v.attachmentIds);
}

export const listVersions = (noteId) =>
  NoteVersion.find({ noteId }, { body: 0, attachmentIds: 0 }).sort({ revision: -1 }).lean();

export const findVersion = (noteId, revision) => NoteVersion.findOne({ noteId, revision }).lean();

// Removes the history of notes that are gone, and returns the files in it.
export async function dropVersions(noteIds) {
  const filter = { noteId: { $in: noteIds } };
  const files = await NoteVersion.distinct("attachmentIds", filter);
  await NoteVersion.deleteMany(filter);
  return files;
}
