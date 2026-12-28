import dotenv from "dotenv";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { cleanUp } from "./services/attachments.js";

const HOUR_MS = 60 * 60 * 1000;

dotenv.config({ quiet: true });

try {
  const config = loadConfig();
  config.warnings.forEach((warning) => console.warn(`Warning: ${warning}`));

  // If the database cannot be reached, requests fail within seconds instead of
  // hanging, and the app can say so.
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8_000, connectTimeoutMS: 8_000, socketTimeoutMS: 10_000 });
  console.log(`MongoDB connected (database: ${mongoose.connection.name})`);

  // Deletes files that no note uses any more. Safe if several servers do it.
  const tidy = () => cleanUp().catch((err) => console.error("File clean-up failed:", err));
  setInterval(tidy, HOUR_MS).unref();
  tidy();

  const server = createApp(config).listen(config.port, (err) => {
    if (err) {
      console.error(`Could not start on port ${config.port}: ${err.message}`);
      process.exit(1);
    }
    console.log(`Server running on http://localhost:${server.address().port}`);
  });
} catch (err) {
  console.error(`Could not start the server: ${err.message}`);
  process.exit(1);
}
