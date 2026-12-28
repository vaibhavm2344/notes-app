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

  const warnings = [];
  if (!env.MONGODB_URI) {
    warnings.push("MONDODB_URI is misspelled. Rename it to MONGODB_URI in Backend/.env.");
  }

  return {
    mongoUri,
    port: readInteger(env, "PORT", { fallback: 3000, min: 1, max: 65535 }),
    allowedOrigins: readOrigins(env.CORS_ORIGIN || "http://localhost:5173"),
    // How many proxies sit in front of the server. Too high a number lets
    // visitors fake their address and avoid rate limits.
    trustProxy: readInteger(env, "TRUST_PROXY", { fallback: 0, min: 0, max: 10 }),
    clerk: {
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
      secretKey: env.CLERK_SECRET_KEY,
    },
    webhookSecret: env.CLERK_WEBHOOK_SIGNING_SECRET || "",
    // How long a note stays in the trash before it is deleted for good.
    trashDays: readInteger(env, "TRASH_DAYS", { fallback: 30, min: 1, max: 365 }),
    // How much space each person's files may take.
    quotaMb: readInteger(env, "ATTACHMENTS_MB_PER_USER", { fallback: 100, min: 1, max: 100_000 }),
    warnings,
  };
}

function readInteger(env, name, { fallback, min, max }) {
  if (!env[name]) return fallback;
  const value = Number(env[name]);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be a whole number between ${min} and ${max}.`);
  }
  return value;
}

// A comma-separated list of exact site addresses. "*" is refused, because the
// API uses cookies and would then trust every website.
function readOrigins(value) {
  return value.split(",").map((item) => {
    const text = item.trim();
    let origin;
    try {
      origin = new URL(text).origin;
    } catch {
      origin = "";
    }
    if (!/^https?:/.test(origin) || origin !== text) {
      throw new Error(
        `CORS_ORIGIN must list addresses like https://example.com, with no path or trailing slash. Got: ${text || "(empty)"}`
      );
    }
    return origin;
  });
}
