import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/auth.js";

export function createAccessToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: "1h",
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] });
}