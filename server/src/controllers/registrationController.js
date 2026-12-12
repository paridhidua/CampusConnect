import {
  cancelVolunteerRegistration,
  listEventParticipants as listParticipants,
  listVolunteerRegistrations,
  registerVolunteerForEvent,
  updateRegistrationStatus as changeRegistrationStatus,
} from "../services/registrationService.js";

function sendResultError(res, result) {
  if (result === "eventNotFound" || result === "notFound") {
    return res.status(404).json({ error: { message: "Event or registration not found." } });
  }
  if (result === "forbidden") {
    return res.status(403).json({ error: { message: "You are not allowed to access this event." } });
  }
  if (result === "duplicate") {
    return res.status(409).json({ error: { message: "You are already registered for this event." } });
  }
  if (result === "full") {
    return res.status(409).json({ error: { message: "Event capacity has been reached." } });
  }
  if (result === "unavailable") {
    return res.status(409).json({ error: { message: "This event is not open for registration." } });
  }
  return null;
}

export async function registerForEvent(req, res, next) {
  try {
    const result = await registerVolunteerForEvent(req.params.id, req.user._id);
    const errorResponse = sendResultError(res, result.result);
    if (errorResponse) return errorResponse;
    return res.status(201).json({ registration: result.registration });
  } catch (error) {
    return next(error);
  }
}

export async function getMyRegistrations(req, res, next) {
  try {
    const registrations = await listVolunteerRegistrations(req.user._id);
    return res.status(200).json({ registrations });
  } catch (error) {
    return next(error);
  }
}

export async function cancelRegistration(req, res, next) {
  try {
    const result = await cancelVolunteerRegistration(
      req.params.registrationId,
      req.user._id,
    );
    const errorResponse = sendResultError(res, result.result);
    if (errorResponse) return errorResponse;
    return res.status(200).json({ registration: result.registration });
  } catch (error) {
    return next(error);
  }
}

export async function getEventParticipants(req, res, next) {
  try {
    const result = await listParticipants(req.params.id, req.user._id);
    const errorResponse = sendResultError(res, result.result);
    if (errorResponse) return errorResponse;
    return res.status(200).json({ event: result.event, registrations: result.registrations });
  } catch (error) {
    return next(error);
  }
}

export async function updateRegistrationStatus(req, res, next) {
  try {
    const result = await changeRegistrationStatus(
      req.params.registrationId,
      req.user._id,
      req.registrationStatus,
    );
    const errorResponse = sendResultError(res, result.result);
    if (errorResponse) return errorResponse;
    return res.status(200).json({ registration: result.registration });
  } catch (error) {
    return next(error);
  }
}