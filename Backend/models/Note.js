import mongoose from "mongoose";

// Notes are keyed by Clerk's userId.
const noteSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    // Either field may be empty; the API rejects notes where both are.
    title: { type: String, default: "" },
    content: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.Note || mongoose.model("Note", noteSchema);
