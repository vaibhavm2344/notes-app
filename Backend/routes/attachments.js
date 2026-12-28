import express, { Router } from "express";
import { addAttachment, FILE_MAX_MB, getAttachment, getData } from "../services/attachments.js";
import { ApiError } from "../middleware/errors.js";

function readName(header) {
  try {
    return decodeURIComponent(header ?? "");
  } catch {
    throw new ApiError(400, "Invalid file name");
  }
}

export function createAttachmentRouter({ quotaMb }) {
  const router = Router();

  // The file is the whole body. `X-File-Name` holds its name, URL-encoded.
  // Anything but this type is refused, so a plain HTML form cannot upload.
  router.post("/", express.raw({ type: "application/octet-stream", limit: `${FILE_MAX_MB}mb` }), async (req, res) => {
    const name = readName(req.get("x-file-name"));
    res.json(await addAttachment(req.user, { data: req.body, name }, quotaMb));
  });

  router.get("/:id", async (req, res) => {
    const file = await getAttachment(req.user, req.params.id);
    // Browsers may keep a copy but must ask each time, so signing out or
    // deleting the file takes effect at once. The bytes never change.
    res.set({ "Cache-Control": "private, no-cache", ETag: `"${file.id}"`, Vary: "Cookie, Authorization" });
    if (req.fresh) return res.status(304).end();

    // Only photos may show inside a page. Everything else is a download.
    const how = file.type.startsWith("image/") && req.query.download === undefined ? "inline" : "attachment";
    res.attachment(file.name);
    res.set("Content-Disposition", res.get("Content-Disposition").replace(/^attachment/, how));
    res.set("Content-Type", file.type === "text/plain" ? "text/plain; charset=utf-8" : file.type);
    res.send(await getData(file));
  });

  return router;
}
