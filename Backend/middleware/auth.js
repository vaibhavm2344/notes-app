import { getAuth } from "@clerk/express";
import { getOrCreateUser } from "../services/users.js";
import { ApiError } from "./errors.js";

// Sets req.user, or stops the request. The record is read every time, so a
// suspension takes effect on the next request.
export async function requireUser(req, res, next) {
  const { userId } = getAuth(req);
  if (!userId) throw new ApiError(401, "Unauthorized");

  const user = await getOrCreateUser(userId);
  if (user.status === "deleted") throw new ApiError(401, "Unauthorized");
  if (user.status !== "active") throw new ApiError(403, "This account is suspended");

  req.user = { id: user._id, role: user.role, status: user.status };
  next();
}
