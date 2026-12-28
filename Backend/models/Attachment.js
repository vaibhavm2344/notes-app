import mongoose from "mongoose";

// What is known about an uploaded file. Its bytes are in AttachmentData, so
// that listing files never loads them.
const attachmentSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
    // Worked out from the bytes, never taken from the browser.
    type: { type: String, required: true },
    size: { type: Number, required: true },
    // Set while no note uses the file. It is deleted a day later, which leaves
    // time to undo removing it.
    unusedSince: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

attachmentSchema.index({ userId: 1 });
attachmentSchema.index({ unusedSince: 1 });

export default mongoose.models.Attachment || mongoose.model("Attachment", attachmentSchema);
