import { ApiError } from "../middleware/errors.js";
import Folder, { FOLDER_DEPTH_MAX, FOLDER_NAME_MAX, FOLDERS_MAX } from "../models/Folder.js";
import Note from "../models/Note.js";
import { ownFolders, visibleNotes } from "../policy.js";

const FOLDER_ID = /^[0-9a-f]{24}$/i;
const DUPLICATE_KEY = 11000;

const toResponse = (folder) => ({
  id: folder._id.toString(),
  name: folder.name,
  parent_id: folder.parentId?.toString() ?? null,
});

function readName(value) {
  if (typeof value !== "string") throw new ApiError(400, "Folder name must be text");
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!name) throw new ApiError(400, "Folder name is empty");
  if (name.length > FOLDER_NAME_MAX) {
    throw new ApiError(400, `Folder name is longer than ${FOLDER_NAME_MAX} characters`);
  }
  return { name, nameKey: name.toLowerCase() };
}

async function rejectDuplicate(save) {
  try {
    return await save();
  } catch (err) {
    if (err.code === DUPLICATE_KEY) throw new ApiError(409, "There is already a folder with this name here");
    throw err;
  }
}

// ---- The tree. Each function takes a map from folder ID to parent ID.

async function loadTree(user) {
  const folders = await Folder.find(ownFolders(user), { parentId: 1 }).lean();
  return new Map(folders.map((f) => [f._id.toString(), f.parentId?.toString() ?? null]));
}

// The folder and everything above it. Null if it leads into a loop.
function pathOf(tree, id) {
  const path = [];
  for (let at = id; at; at = tree.get(at) ?? null) {
    if (path.includes(at)) return null;
    path.push(at);
  }
  return path;
}

// The folder and everything below it.
function insideOf(tree, id) {
  const found = [id];
  for (const at of found) {
    for (const [child, parent] of tree) if (parent === at && !found.includes(child)) found.push(child);
  }
  return found;
}

function heightOf(tree, id) {
  const inside = insideOf(tree, id);
  return Math.max(...inside.map((child) => pathOf(tree, child).indexOf(id) + 1));
}

// ----

// The folder must be this person's. Returns null for "no folder".
export async function readFolderId(user, value) {
  if (value === null) return null;
  if (typeof value !== "string" || !FOLDER_ID.test(value)) throw new ApiError(400, "Invalid folder ID");
  const id = value.toLowerCase();
  if (!(await Folder.exists({ ...ownFolders(user), _id: id }))) throw new ApiError(400, "Unknown folder");
  return id;
}

// For the list of notes: a folder shows what is in its subfolders too.
export async function folderWithInside(user, id) {
  const tree = await loadTree(user);
  return tree.has(id) ? insideOf(tree, id) : [];
}

// For the search: per word, the folders with that word in their name, and the
// folders inside those.
export async function foldersNamed(user, words) {
  const folders = await Folder.find(ownFolders(user), { nameKey: 1, parentId: 1 }).lean();
  const tree = new Map(folders.map((f) => [f._id.toString(), f.parentId?.toString() ?? null]));
  return words.map((word) => {
    const named = folders.filter((f) => f.nameKey.includes(word));
    return [...new Set(named.flatMap((f) => insideOf(tree, f._id.toString())))];
  });
}

export async function listFolders(user) {
  const folders = await Folder.find(ownFolders(user)).sort({ nameKey: 1 });
  return folders.map(toResponse);
}

export async function createFolder(user, body) {
  const fields = readName(body?.name);
  const parentId = await readFolderId(user, body.parentId ?? null);
  const tree = await loadTree(user);
  if (tree.size >= FOLDERS_MAX) throw new ApiError(400, `You can have up to ${FOLDERS_MAX} folders`);
  if (parentId && pathOf(tree, parentId).length >= FOLDER_DEPTH_MAX) {
    throw new ApiError(400, `Folders can be ${FOLDER_DEPTH_MAX} levels deep`);
  }
  return toResponse(await rejectDuplicate(() => Folder.create({ ...fields, parentId, userId: user.id })));
}

export async function updateFolder(user, id, body) {
  if (!FOLDER_ID.test(id)) throw new ApiError(400, "Invalid folder ID");
  const filter = { ...ownFolders(user), _id: id };
  const before = await Folder.findOne(filter);
  if (!before) throw new ApiError(404, "Not found");

  const change = body?.name !== undefined ? readName(body.name) : {};
  if (body?.parentId !== undefined) {
    change.parentId = await readFolderId(user, body.parentId);
    const tree = await loadTree(user);
    if (change.parentId && insideOf(tree, before.id).includes(change.parentId)) {
      throw new ApiError(400, "A folder cannot go inside itself");
    }
    const above = change.parentId ? pathOf(tree, change.parentId).length : 0;
    if (above + heightOf(tree, before.id) > FOLDER_DEPTH_MAX) {
      throw new ApiError(400, `Folders can be ${FOLDER_DEPTH_MAX} levels deep`);
    }
  }
  if (Object.keys(change).length === 0) throw new ApiError(400, "Nothing to change");

  const updated = await rejectDuplicate(() =>
    Folder.findOneAndUpdate(filter, { $set: change }, { returnDocument: "after" })
  );
  if (!updated) throw new ApiError(404, "Not found");

  // Two moves at the same moment can each look fine and form a loop together.
  // Whoever sees one afterwards takes their own move back.
  if (change.parentId && pathOf(await loadTree(user), before.id) === null) {
    await Folder.updateOne(filter, { $set: { parentId: before.parentId } });
    throw new ApiError(409, "The folders were moved somewhere else at the same time. Try again");
  }
  return toResponse(updated);
}

// Deletes the folder and the ones inside it. Notes are never deleted: they
// move to the folder above, or out of folders.
export async function deleteFolder(user, id) {
  if (!FOLDER_ID.test(id)) throw new ApiError(400, "Invalid folder ID");
  const folder = await Folder.findOne({ ...ownFolders(user), _id: id });
  if (!folder) throw new ApiError(404, "Not found");
  const inside = insideOf(await loadTree(user), folder.id);
  await Note.updateMany(
    { ...visibleNotes(user), folderId: { $in: inside } },
    { $set: { folderId: folder.parentId } },
    { timestamps: false }
  );
  await Folder.deleteMany({ ...ownFolders(user), _id: { $in: inside } });
  return { moved_to: folder.parentId?.toString() ?? null };
}
