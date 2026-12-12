import Registration from "../models/Registration.js";

const registrationStatuses = Registration.schema.path("status").enumValues;

function sendValidationError(res, message) {
  return res.status(400).json({ error: { message } });
}

function isObjectBody(body) {
  return body !== null && typeof body === "object" && !Array.isArray(body);
}

function validateObjectId(value, label, res) {
  if (!/^[a-f\d]{24}$/i.test(value)) {
    sendValidationError(res, `${label} must be a valid ObjectId.`);
    return false;
  }
  return true;
}

export function validateRegistrationId(req, res, next) {
  if (!validateObjectId(req.params.registrationId, "Registration ID", res)) {
    return;
  }
  return next();
}

export function validateRegistrationStatus(req, res, next) {
  if (!isObjectBody(req.body)) {
    return sendValidationError(res, "Request body must be a JSON object.");
  }
  if (typeof req.body.status !== "string" || !registrationStatuses.includes(req.body.status)) {
    return sendValidationError(res, "Invalid registration status.");
  }

  req.registrationStatus = req.body.status;
  return next();
}

export function validateEventRegistrationId(req, res, next) {
  if (!validateObjectId(req.params.id, "Event ID", res)) return;
  return next();
}