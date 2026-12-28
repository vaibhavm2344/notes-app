import mongoose from "mongoose";

export const TITLE_MAX = 300;
export const CONTENT_MAX = 50_000;

const noteSchema = new mongoose.Schema(
  {
    // Clerk's user ID.
    userId: { type: String, required: true },
    // Either field may be empty; the API rejects notes where both are.
    title: { type: String, default: "", maxlength: TITLE_MAX },
    content: { type: String, default: "", maxlength: CONTENT_MAX },
  },
  { timestamps: true }
);

// Matches the list query exactly, so MongoDB never sorts in memory.
noteSchema.index({ userId: 1, createdAt: -1, _id: -1 });

export default mongoose.models.Note || mongoose.model("Note", noteSchema);
