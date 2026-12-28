import { Router } from "express";
import { emptyTrash } from "../services/notes.js";

const router = Router();

router.delete("/", async (req, res) => {
  res.json(await emptyTrash(req.user));
});

export default router;
