import { rateLimit } from "express-rate-limit";
import { ApiError } from "./errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Browsers send Origin with every write. Refusing unknown ones stops another
// website from using a visitor's session cookie. Tools such as curl send none.
export function checkOrigin(allowedOrigins) {
  return (req, res, next) => {
    const { origin } = req.headers;
    if (!SAFE_METHODS.has(req.method) && origin && !allowedOrigins.includes(origin)) {
      throw new ApiError(403, "Request came from an unknown site");
    }
    next();
  };
}

// Counts are kept in memory, so each server counts on its own. Running more
// than one server needs a shared store.
function limiter(limit, options = {}) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: "Too many requests" }),
    ...options,
  });
}

export const DEFAULT_LIMITS = { perAddress: 1200, perUser: 900, writesPerUser: 120 };

export function createLimiters(limits) {
  const byUser = { keyGenerator: (req) => req.user.id };
  return {
    perAddress: limiter(limits.perAddress),
    perUser: limiter(limits.perUser, byUser),
    writesPerUser: limiter(limits.writesPerUser, {
      ...byUser,
      skip: (req) => SAFE_METHODS.has(req.method),
    }),
  };
}
