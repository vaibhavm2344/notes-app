import mongoose from "mongoose";

// The text of a note as it was before a later change.
const noteVersionSchema = new mongoose.Schema({
  noteId: { type: mongoose.Schema.Types.ObjectId, required: true },
  revision: { type: Number, required: true },
  authorId: { type: String, required: true },
  savedAt: { type: Date, required: true },
  title: { type: String, default: "" },
  content: { type: String, default: "" },
  body: { type: mongoose.Schema.Types.Mixed, default: null },
  previewBody: { type: mongoose.Schema.Types.Mixed, default: null },
  coverId: { type: mongoose.Schema.Types.ObjectId, default: null },
  attachmentIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
});

noteVersionSchema.index({ noteId: 1, revision: -1 }, { unique: true });
noteVersionSchema.index({ attachmentIds: 1 });

export default mongoose.models.NoteVersion || mongoose.model("NoteVersion", noteVersionSchema);
