import {
  loginUser,
  registerVolunteer,
  toSafeUser,
} from "../services/authService.js";
import {
  validateLoginInput,
  validateRegistrationInput,
} from "../validators/authValidators.js";

function sendError(res, status, message) {
  return res.status(status).json({ error: { message } });
}

export async function register(req, res, next) {
  const validation = validateRegistrationInput(req.body);
  if (validation.error) return sendError(res, 400, validation.error);

  try {
    const user = await registerVolunteer(validation.value);
    if (!user) return sendError(res, 409, "An account with this email already exists.");

    return res.status(201).json({ user });
  } catch (error) {
    if (error?.code === 11000) {
      return sendError(res, 409, "An account with this email already exists.");
    }
    return next(error);
  }
}

export async function login(req, res, next) {
  const validation = validateLoginInput(req.body);
  if (validation.error) return sendError(res, 400, validation.error);

  try {
    const result = await loginUser(validation.value);
    if (!result) return sendError(res, 401, "Invalid email or password.");

    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export function getCurrentUser(req, res) {
  return res.status(200).json({ user: toSafeUser(req.user) });
}