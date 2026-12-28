import dotenv from "dotenv";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

dotenv.config({ quiet: true });

try {
  const config = loadConfig();
  config.warnings.forEach((warning) => console.warn(`Warning: ${warning}`));

  await mongoose.connect(config.mongoUri);
  console.log(`MongoDB connected (database: ${mongoose.connection.name})`);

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
