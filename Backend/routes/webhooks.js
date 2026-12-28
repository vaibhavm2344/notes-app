import express, { Router } from "express";
import { verifyWebhook } from "@clerk/express/webhooks";
import { ApiError } from "../middleware/errors.js";
import { deleteAccount } from "../services/users.js";

// Receives account events from Clerk. The signature is the only proof of who
// sent them, and it covers the exact bytes, so the body is read unparsed.
export function createWebhookRouter(signingSecret) {
  const router = Router();

  router.post("/clerk", express.raw({ type: "application/json", limit: "100kb" }), async (req, res) => {
    let event;
    try {
      event = await verifyWebhook(req, { signingSecret });
    } catch {
      throw new ApiError(400, "Invalid signature");
    }

    if (event.type === "user.deleted" && event.data.id) await deleteAccount(event.data.id);
    res.sendStatus(204);
  });

  return router;
}
