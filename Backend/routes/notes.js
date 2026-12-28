import { Router } from "express";
import * as notes from "../services/notes.js";

const router = Router();

router.get("/", async (req, res) => {
  res.json(await notes.listNotes(req.user, req.query));
});

router.post("/", async (req, res) => {
  res.json(await notes.createNote(req.user, req.body));
});

router.put("/:id", async (req, res) => {
  res.json(await notes.updateNote(req.user, req.params.id, req.body));
});

router.delete("/:id", async (req, res) => {
  await notes.deleteNote(req.user, req.params.id);
  res.sendStatus(200);
});

export default router;
