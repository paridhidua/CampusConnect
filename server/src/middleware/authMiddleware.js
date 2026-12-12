import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { verifyAccessToken } from "../services/tokenService.js";

function sendUnauthorized(res, message) {
  return res.status(401).json({ error: { message } });
}

export async function authenticateToken(req, res, next) {
  const authorization = req.get("authorization");
  const match = /^Bearer\s+(\S+)$/i.exec(authorization ?? "");

  if (!match) return sendUnauthorized(res, "Authentication is required.");

  try {
    const payload = verifyAccessToken(match[1]);
    if (
      typeof payload !== "object" ||
      typeof payload.sub !== "string" ||
      !mongoose.isValidObjectId(payload.sub)
    ) {
      return sendUnauthorized(res, "Invalid or expired access token.");
    }

    const user = await User.findById(payload.sub);
    if (!user) return sendUnauthorized(res, "Invalid or expired access token.");

    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return sendUnauthorized(res, "Invalid or expired access token.");
    }
    return next(error);
  }
}

export function authorizeRoles(...allowedRoles) {
  return function roleAuthorization(req, res, next) {
    if (!req.user) return sendUnauthorized(res, "Authentication is required.");
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: { message: "You are not allowed to perform this action." } });
    }
    return next();
  };
}