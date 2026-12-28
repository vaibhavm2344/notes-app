import mongoose from "mongoose";
import { COLORS } from "./colors.js";

export const LABEL_NAME_MAX = 50;
export const LABELS_MAX = 100;

const labelSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true, maxlength: LABEL_NAME_MAX },
    // The name in lower case, so "Work" and "work" count as the same label.
    nameKey: { type: String, required: true },
    color: { type: String, enum: COLORS, default: "none" },
  },
  { timestamps: true }
);

labelSchema.index({ userId: 1, nameKey: 1 }, { unique: true });

export default mongoose.models.Label || mongoose.model("Label", labelSchema);
