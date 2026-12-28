import mongoose from "mongoose";
import { COLORS } from "./colors.js";

export const TITLE_MAX = 300;
export const CONTENT_MAX = 50_000;

const noteSchema = new mongoose.Schema(
  {
    // Clerk's user ID.
    userId: { type: String, required: true },
    // Either field may be empty; the API rejects notes where both are.
    title: { type: String, default: "", maxlength: TITLE_MAX },
    // Plain text, for search and previews. Made from `body` when there is one.
    // Marks such as list bullets can take it a little past CONTENT_MAX.
    content: { type: String, default: "" },
    // Formatted text as a tree of nodes, checked by services/richText.js.
    // Notes from before the editor have none until they are edited.
    body: { type: mongoose.Schema.Types.Mixed, default: null },
    // Files shown in `body`.
    attachmentIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    // The start of `body`, for cards, and the first photo in it.
    previewBody: { type: mongoose.Schema.Types.Mixed, default: null },
    coverId: { type: mongoose.Schema.Types.ObjectId, default: null },
    // { done, total } of the checklist items. Notes from before this field have
    // none, and get theirs worked out when they are listed.
    checklist: { type: mongoose.Schema.Types.Mixed },
    // When a version was last kept, and who wrote the present text.
    versionedAt: { type: Date, default: null },
    editedBy: { type: String, default: null },
    // Made by the client for each new note, so sending it twice adds one note.
    clientKey: { type: String },

    // Notes made before these fields existed simply lack them, which means
    // the same as the defaults.
    pinned: { type: Boolean, default: false },
    color: { type: String, enum: COLORS, default: "none" },
    labelIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    folderId: { type: mongoose.Schema.Types.ObjectId, default: null },
    archivedAt: { type: Date, default: null },
    trashedAt: { type: Date, default: null },
    // Set only while in the trash. MongoDB deletes the note after this time.
    purgeAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// These match the list query in its usual orders, so MongoDB never sorts in memory.
noteSchema.index({ userId: 1, createdAt: -1, _id: -1 });
noteSchema.index({ userId: 1, updatedAt: -1, _id: -1 });

noteSchema.index(
  { userId: 1, clientKey: 1 },
  { unique: true, partialFilterExpression: { clientKey: { $exists: true } } }
);
noteSchema.index({ attachmentIds: 1 });
noteSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.Note || mongoose.model("Note", noteSchema);
