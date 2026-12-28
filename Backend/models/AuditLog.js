import mongoose from "mongoose";

const KEEP_DAYS = 365;

// Who did what, to which record, and when. Never store note text here.
const auditLogSchema = new mongoose.Schema({
  actorId: { type: String, required: true },
  action: { type: String, required: true },
  targetId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

auditLogSchema.index({ actorId: 1, createdAt: -1 });
// MongoDB removes entries by itself after this time.
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEEP_DAYS * 24 * 60 * 60 });

export default mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
