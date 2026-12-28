import { clerkMiddleware } from "@clerk/express";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { requireUser } from "./middleware/auth.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { checkOrigin, createLimiters, DEFAULT_LIMITS } from "./middleware/security.js";
import { createAttachmentRouter } from "./routes/attachments.js";
import countRoutes from "./routes/counts.js";
import folderRoutes from "./routes/folders.js";
import labelRoutes from "./routes/labels.js";
import { createNoteRouter } from "./routes/notes.js";
import trashRoutes from "./routes/trash.js";
import { createWebhookRouter } from "./routes/webhooks.js";

// Room for the longest allowed note with its formatting, including letters that
// take several bytes.
const BODY_LIMIT = "2mb";

// Builds the app without starting it, so tests can run it on their own port.
// The order below matters: cheap checks first, then identity, then the routes.
export function createApp({ allowedOrigins, clerk, trustProxy = 0, webhookSecret = "", trashDays = 30, quotaMb = 100, limits = {} }) {
  const limiters = createLimiters({ ...DEFAULT_LIMITS, ...limits });
  const app = express();
  app.set("trust proxy", trustProxy);

  // The API only returns data, so browsers may load nothing from its responses.
  app.use(
    helmet({
      contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    })
  );
  app.use(limiters.perAddress);

  // Before the origin check and sign-in, because Clerk's servers call it.
  if (webhookSecret) app.use("/api/webhooks", createWebhookRouter(webhookSecret));

  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(checkOrigin(allowedOrigins));
  app.use(clerkMiddleware({ ...clerk, authorizedParties: allowedOrigins }));
  app.use("/api", requireUser, limiters.perUser, limiters.writesPerUser);
  app.use("/api/attachments", createAttachmentRouter({ quotaMb }));
  app.use(express.json({ limit: BODY_LIMIT }));

  app.use("/api/notes", createNoteRouter({ trashDays }));
  app.use("/api/trash", trashRoutes);
  app.use("/api/counts", countRoutes);
  app.use("/api/labels", labelRoutes);
  app.use("/api/folders", folderRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
