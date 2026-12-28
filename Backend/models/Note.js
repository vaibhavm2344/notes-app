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
    content: { type: String, default: "", maxlength: CONTENT_MAX },

    // Notes made before these fields existed simply lack them, which means
    // the same as the defaults.
    pinned: { type: Boolean, default: false },
    color: { type: String, enum: COLORS, default: "none" },
    labelIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    archivedAt: { type: Date, default: null },
    trashedAt: { type: Date, default: null },
    // Set only while in the trash. MongoDB deletes the note after this time.
    purgeAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Matches the list query exactly, so MongoDB never sorts in memory.
noteSchema.index({ userId: 1, createdAt: -1, _id: -1 });

noteSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.Note || mongoose.model("Note", noteSchema);
