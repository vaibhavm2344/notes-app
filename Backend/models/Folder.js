import mongoose from "mongoose";

export const FOLDER_NAME_MAX = 50;
export const FOLDERS_MAX = 200;
export const FOLDER_DEPTH_MAX = 5;

const folderSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true, maxlength: FOLDER_NAME_MAX },
    // The name in lower case, so "Work" and "work" count as the same name.
    nameKey: { type: String, required: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true }
);

// Two folders in the same place cannot share a name.
folderSchema.index({ userId: 1, parentId: 1, nameKey: 1 }, { unique: true });

export default mongoose.models.Folder || mongoose.model("Folder", folderSchema);
