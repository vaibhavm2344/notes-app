import { ApiError } from "../middleware/errors.js";
import { COLORS } from "../models/colors.js";
import Label, { LABEL_NAME_MAX, LABELS_MAX } from "../models/Label.js";
import Note from "../models/Note.js";
import { ownLabels, visibleNotes } from "../policy.js";

const LABEL_ID = /^[0-9a-f]{24}$/i;
const DUPLICATE_KEY = 11000;

const toResponse = (label) => ({ id: label._id.toString(), name: label.name, color: label.color });

function readName(value) {
  if (typeof value !== "string") throw new ApiError(400, "Label name must be text");
  // One line, with single spaces, so two labels cannot look the same.
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!name) throw new ApiError(400, "Label name is empty");
  if (name.length > LABEL_NAME_MAX) {
    throw new ApiError(400, `Label name is longer than ${LABEL_NAME_MAX} characters`);
  }
  return { name, nameKey: name.toLowerCase() };
}

function readColor(value) {
  if (!COLORS.includes(value)) throw new ApiError(400, "Unknown color");
  return { color: value };
}

async function rejectDuplicate(save) {
  try {
    return await save();
  } catch (err) {
    if (err.code === DUPLICATE_KEY) throw new ApiError(409, "You already have a label with this name");
    throw err;
  }
}

function ownLabel(user, id) {
  if (!LABEL_ID.test(id)) throw new ApiError(400, "Invalid label ID");
  return { ...ownLabels(user), _id: id };
}

// Checks labels sent for a note. Every one must belong to this person.
export async function readLabelIds(user, value) {
  if (!Array.isArray(value) || value.length > LABELS_MAX || !value.every((id) => typeof id === "string" && LABEL_ID.test(id))) {
    throw new ApiError(400, "Labels must be a list of label IDs");
  }
  const ids = [...new Set(value.map((id) => id.toLowerCase()))];
  if (ids.length === 0) return [];
  const found = await Label.countDocuments({ ...ownLabels(user), _id: { $in: ids } });
  if (found !== ids.length) throw new ApiError(400, "Unknown label");
  return ids;
}

export async function listLabels(user) {
  const labels = await Label.find(ownLabels(user)).sort({ nameKey: 1 });
  return labels.map(toResponse);
}

export async function createLabel(user, body) {
  const fields = { ...readName(body?.name), ...readColor(body?.color ?? "none") };
  if ((await Label.countDocuments(ownLabels(user))) >= LABELS_MAX) {
    throw new ApiError(400, `You can have up to ${LABELS_MAX} labels`);
  }
  return toResponse(await rejectDuplicate(() => Label.create({ ...fields, userId: user.id })));
}

export async function updateLabel(user, id, body) {
  const filter = ownLabel(user, id);
  const change = {
    ...(body?.name !== undefined && readName(body.name)),
    ...(body?.color !== undefined && readColor(body.color)),
  };
  if (Object.keys(change).length === 0) throw new ApiError(400, "Nothing to change");
  const label = await rejectDuplicate(() =>
    Label.findOneAndUpdate(filter, { $set: change }, { returnDocument: "after" })
  );
  if (!label) throw new ApiError(404, "Not found");
  return toResponse(label);
}

// Removes the label from every note first. The notes themselves stay.
export async function deleteLabel(user, id) {
  const filter = ownLabel(user, id);
  if (!(await Label.exists(filter))) throw new ApiError(404, "Not found");
  await Note.updateMany({ ...visibleNotes(user), labelIds: id }, { $pull: { labelIds: id } }, { timestamps: false });
  await Label.deleteOne(filter);
}
