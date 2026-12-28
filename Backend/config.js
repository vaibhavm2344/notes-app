// Reads and checks environment variables. Throws one message listing every
// missing variable, so a bad setup fails at startup and not on each request.
export function loadConfig(env = process.env) {
  // MONDODB_URI is the old, misspelled name. It still works for now.
  const mongoUri = env.MONGODB_URI || env.MONDODB_URI;

  const missing = [];
  if (!mongoUri) missing.push("MONGODB_URI");
  if (!env.CLERK_PUBLISHABLE_KEY) missing.push("CLERK_PUBLISHABLE_KEY");
  if (!env.CLERK_SECRET_KEY) missing.push("CLERK_SECRET_KEY");
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variables: ${missing.join(", ")}. ` +
        "Add them to Backend/.env (see Backend/.env.example)."
    );
  }

  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a number between 1 and 65535.");
  }

  const warnings = [];
  if (!env.MONGODB_URI) {
    warnings.push("MONDODB_URI is misspelled. Rename it to MONGODB_URI in Backend/.env.");
  }

  return {
    mongoUri,
    port,
    corsOrigin: env.CORS_ORIGIN || "http://localhost:5173",
    clerk: {
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
      secretKey: env.CLERK_SECRET_KEY,
    },
    warnings,
  };
}
