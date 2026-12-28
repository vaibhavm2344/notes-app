import mongoose from "mongoose";
import { ROLES } from "../policy.js";

// Clerk holds names, emails and passwords. This record adds only what the API
// needs to decide access, and is read on every request so changes apply at once.
const userSchema = new mongoose.Schema(
  {
    _id: String, // Clerk's user ID.
    role: { type: String, enum: Object.values(ROLES), default: ROLES.USER },
    // "deleted" stays on record so an old session cannot revive the account.
    status: { type: String, enum: ["active", "suspended", "deleted"], default: "active" },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
