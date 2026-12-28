import mongoose from "mongoose";

// The bytes of an uploaded file, under the same ID as its Attachment. MongoDB
// allows 16 MB per record, and uploads are kept well below that.
const schema = new mongoose.Schema({ data: { type: Buffer, required: true } }, { versionKey: false });

export default mongoose.models.AttachmentData || mongoose.model("AttachmentData", schema, "attachmentdata");
