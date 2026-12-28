import express from "express";
import cors from "cors";
import { clerkMiddleware, getAuth } from "@clerk/express";
import Note from "./models/Note.js";
import { errorHandler, notFound } from "./middleware/errors.js";

const NOTE_ID = /^[0-9a-f]{24}$/i;

function requireUser(req, res, next) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = userId;
  next();
}

function toResponse(note) {
  return {
    id: note._id.toString(),
    title: note.title,
    content: note.content,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
    revision: note.__v ?? 0,
  };
}

// Picks out only the fields a user may set. Anything else in the body, such as
// userId, is ignored. Returns an error message when the note is not valid.
function readNote(body) {
  const { title = "", content = "" } = body || {};
  if (typeof title !== "string" || typeof content !== "string") {
    return { error: "Title and content must be text" };
  }
  if (!title.trim() && !content.trim()) return { error: "Note is empty" };
  return { fields: { title, content } };
}

function requireNoteId(req, res, next) {
  if (!NOTE_ID.test(req.params.id)) return res.status(400).json({ error: "Invalid note ID" });
  next();
}

// Builds the app without starting it, so tests can run it on their own port.
export function createApp({ corsOrigin, clerk }) {
  const app = express();
  app.disable("x-powered-by");

  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json());
  app.use(clerkMiddleware(clerk));
  app.use("/api", requireUser);

  app.get("/api/notes", async (req, res) => {
    const notes = await Note.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(notes.map(toResponse));
  });

  app.post("/api/notes", async (req, res) => {
    const { fields, error } = readNote(req.body);
    if (error) return res.status(400).json({ error });

    const created = await Note.create({ ...fields, userId: req.userId });
    res.json(toResponse(created));
  });

  // Replaces a note's title and content. `revision` is the one the client
  // loaded; if the note has changed since, nothing is overwritten.
  app.put("/api/notes/:id", requireNoteId, async (req, res) => {
    const { fields, error } = readNote(req.body);
    if (error) return res.status(400).json({ error });

    const { revision } = req.body;
    if (!Number.isInteger(revision) || revision < 0) {
      return res.status(400).json({ error: "Revision is required" });
    }

    const owned = { _id: req.params.id, userId: req.userId };
    const updated = await Note.findOneAndUpdate(
      // A note stored without a revision counts as revision 0.
      { ...owned, __v: revision === 0 ? { $in: [0, null] } : revision },
      { $set: fields, $inc: { __v: 1 } },
      { returnDocument: "after" }
    );
    if (updated) return res.json(toResponse(updated));

    const current = await Note.findOne(owned);
    if (!current) return res.status(404).json({ error: "Not found" });
    res.status(409).json({ error: "Note has changed", note: toResponse(current) });
  });

  app.delete("/api/notes/:id", requireNoteId, async (req, res) => {
    const result = await Note.deleteOne({ _id: req.params.id, userId: req.userId });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Not found" });
    res.sendStatus(200);
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
