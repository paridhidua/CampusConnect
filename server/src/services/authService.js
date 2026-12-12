import User from "../models/User.js";
import { createAccessToken } from "./tokenService.js";

export function toSafeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function registerVolunteer({ name, email, password }) {
  const existingUser = await User.exists({ email });
  if (existingUser) return null;

  const user = new User({ name, email, password, role: "volunteer" });
  await user.save();

  return toSafeUser(user);
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.verifyPassword(password))) return null;

  return {
    user: toSafeUser(user),
    token: createAccessToken(user.id),
  };
}