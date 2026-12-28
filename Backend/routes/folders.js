import { Router } from "express";
import * as folders from "../services/folders.js";

const router = Router();

router.get("/", async (req, res) => {
  res.json({ folders: await folders.listFolders(req.user) });
});

router.post("/", async (req, res) => {
  res.json(await folders.createFolder(req.user, req.body));
});

router.patch("/:id", async (req, res) => {
  res.json(await folders.updateFolder(req.user, req.params.id, req.body));
});

router.delete("/:id", async (req, res) => {
  res.json(await folders.deleteFolder(req.user, req.params.id));
});

export default router;
