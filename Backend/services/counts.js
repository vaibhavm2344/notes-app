import Note from "../models/Note.js";
import { visibleNotes } from "../policy.js";

const total = (match) => [{ $match: match }, { $count: "n" }];
const ACTIVE = { trashedAt: null, archivedAt: null };
const byId = (rows) => Object.fromEntries(rows.map((row) => [row._id.toString(), row.n]));

// How many notes there are in each place, for the sidebar. Folders and labels
// count the notes in the main list only, as their pages do. A folder's number
// leaves out the folders inside it.
export async function countNotes(user) {
  const [found] = await Note.aggregate([
    { $match: visibleNotes(user) },
    { $project: { _id: 0, pinned: 1, archivedAt: 1, trashedAt: 1, folderId: 1, labelIds: 1 } },
    {
      $facet: {
        active: total(ACTIVE),
        pinned: total({ ...ACTIVE, pinned: true }),
        archive: total({ trashedAt: null, archivedAt: { $ne: null } }),
        trash: total({ trashedAt: { $ne: null } }),
        folders: [{ $match: { ...ACTIVE, folderId: { $ne: null } } }, { $group: { _id: "$folderId", n: { $sum: 1 } } }],
        labels: [{ $match: ACTIVE }, { $unwind: "$labelIds" }, { $group: { _id: "$labelIds", n: { $sum: 1 } } }],
      },
    },
  ]);
  const one = (name) => found[name][0]?.n ?? 0;
  return {
    active: one("active"),
    pinned: one("pinned"),
    archive: one("archive"),
    trash: one("trash"),
    folders: byId(found.folders),
    labels: byId(found.labels),
  };
}
