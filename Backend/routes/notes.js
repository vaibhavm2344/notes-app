import { Router } from "express";
import * as notes from "../services/notes.js";

export function createNoteRouter({ trashDays }) {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await notes.listNotes(req.user, req.query));
  });

  router.post("/", async (req, res) => {
    res.json(await notes.createNote(req.user, req.body));
  });

  router.get("/:id", async (req, res) => {
    res.json(await notes.getNote(req.user, req.params.id));
  });

  router.put("/:id", async (req, res) => {
    res.json(await notes.updateNote(req.user, req.params.id, req.body));
  });

  router.patch("/:id", async (req, res) => {
    res.json(await notes.organizeNote(req.user, req.params.id, req.body));
  });

  router.get("/:id/versions", async (req, res) => {
    res.json({ versions: await notes.getVersions(req.user, req.params.id) });
  });

  router.get("/:id/versions/:revision", async (req, res) => {
    res.json(await notes.getVersion(req.user, req.params.id, req.params.revision));
  });

  router.post("/:id/versions/:revision/restore", async (req, res) => {
    res.json(await notes.restoreVersion(req.user, req.params.id, req.params.revision, req.body));
  });

  router.post("/:id/trash", async (req, res) => {
    res.json(await notes.trashNote(req.user, req.params.id, trashDays));
  });

  router.post("/:id/restore", async (req, res) => {
    res.json(await notes.restoreNote(req.user, req.params.id));
  });

  router.delete("/:id", async (req, res) => {
    await notes.deleteNote(req.user, req.params.id);
    res.sendStatus(200);
  });

  return router;
}
