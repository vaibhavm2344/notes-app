import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { clerkMiddleware, getAuth } from "@clerk/express";

dotenv.config();

const app = express();
const port = 3000;

const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

// Clerk auth middleware.
app.use(clerkMiddleware());

// MongoDB Notes model keyed by Clerk's userId.
const noteSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

const Note = mongoose.models.Note || mongoose.model("Note", noteSchema);

mongoose
  .connect(process.env.MONDODB_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

function requireClerkUserId(req, res) {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return userId;
}

app.get("/api/notes", async (req, res) => {
  const userId = requireClerkUserId(req, res);
  if (!userId) return;

  const notes = await Note.find({ userId }).sort({ createdAt: -1 });
  res.json(
    notes.map((n) => ({
      id: n._id.toString(),
      title: n.title,
      content: n.content,
      created_at: n.createdAt,
    }))
  );
});

app.post("/api/notes", async (req, res) => {
  const userId = requireClerkUserId(req, res);
  if (!userId) return;

  const { title, content } = req.body || {};
  if (typeof title !== "string" || typeof content !== "string") {
    return res.status(400).json({ error: "Missing title/content" });
  }

  const created = await Note.create({ userId, title, content });
  res.json({
    id: created._id.toString(),
    title: created.title,
    content: created.content,
    created_at: created.createdAt,
  });
});

app.delete("/api/notes/:id", async (req, res) => {
  const userId = requireClerkUserId(req, res);
  if (!userId) return;

  const result = await Note.deleteOne({ _id: req.params.id, userId });
  if (result.deletedCount === 0) return res.status(404).json({ error: "Not found" });

  res.sendStatus(200);
});

// `app.listen` is started after successful Mongo connection above.