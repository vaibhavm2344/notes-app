import { Router } from "express";
import { countNotes } from "../services/counts.js";

const router = Router();

router.get("/", async (req, res) => {
  res.json(await countNotes(req.user));
});

export default router;
