import Folder from "../models/Folder.js";
import Label from "../models/Label.js";
import Note from "../models/Note.js";
import User from "../models/User.js";
import { removeAllFiles } from "./attachments.js";
import { audit } from "./audit.js";
import { dropVersions } from "./versions.js";

const DUPLICATE_KEY = 11000;

// Finds the user's record, creating it on their first request.
export async function getOrCreateUser(id) {
  const existing = await User.findById(id);
  if (existing) return existing;
  try {
    const created = await User.create({ _id: id });
    await audit(id, "user.created", id);
    return created;
  } catch (err) {
    // Two first requests arrived together, and the other one made the record.
    if (err.code === DUPLICATE_KEY) return User.findById(id);
    throw err;
  }
}

// Blocks the account first, so no new note can appear during the clean-up.
// Safe to repeat, because Clerk resends a webhook that fails part-way.
export async function deleteAccount(id) {
  await User.updateOne({ _id: id }, { $set: { status: "deleted", role: "user" } }, { upsert: true });
  await dropVersions(await Note.distinct("_id", { userId: id }));
  await Note.deleteMany({ userId: id });
  await Folder.deleteMany({ userId: id });
  await Label.deleteMany({ userId: id });
  await removeAllFiles(id);
  await audit(id, "user.deleted", id);
}
