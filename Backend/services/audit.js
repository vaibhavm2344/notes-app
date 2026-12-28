import AuditLog from "../models/AuditLog.js";

// A failed audit write is reported but does not undo the user's action.
export async function audit(actorId, action, targetId) {
  try {
    await AuditLog.create({ actorId, action, targetId });
  } catch (err) {
    console.error(`Audit entry not saved (${action}):`, err);
  }
}
