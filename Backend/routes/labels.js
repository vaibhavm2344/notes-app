import { Router } from "express";
import * as labels from "../services/labels.js";

const router = Router();

router.get("/", async (req, res) => {
  res.json({ labels: await labels.listLabels(req.user) });
});

router.post("/", async (req, res) => {
  res.json(await labels.createLabel(req.user, req.body));
});

router.patch("/:id", async (req, res) => {
  res.json(await labels.updateLabel(req.user, req.params.id, req.body));
});

router.delete("/:id", async (req, res) => {
  await labels.deleteLabel(req.user, req.params.id);
  res.sendStatus(200);
});

export default router;
