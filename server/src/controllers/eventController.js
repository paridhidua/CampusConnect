import {
  createEvent as createEventRecord,
  deleteOwnedEvent,
  findEventById,
  listEvents as listEventRecords,
  updateOwnedEvent,
} from "../services/eventService.js";

export async function listEvents(req, res, next) {
  try {
    const result = await listEventRecords(req.eventListOptions);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function getEvent(req, res, next) {
  try {
    const event = await findEventById(req.params.id);
    if (!event) return res.status(404).json({ error: { message: "Event not found." } });

    return res.status(200).json({ event });
  } catch (error) {
    return next(error);
  }
}

export async function createEvent(req, res, next) {
  try {
    const event = await createEventRecord({
      ...req.eventInput,
      organizer: req.user._id,
    });
    return res.status(201).json({ event });
  } catch (error) {
    return next(error);
  }
}

function sendOwnershipResult(res, result) {
  if (result.result === "notFound") {
    return res.status(404).json({ error: { message: "Event not found." } });
  }
  if (result.result === "forbidden") {
    return res.status(403).json({ error: { message: "You do not own this event." } });
  }
  return null;
}

export async function updateEvent(req, res, next) {
  try {
    const result = await updateOwnedEvent(
      req.params.id,
      req.user._id,
      req.eventInput,
    );
    const ownershipResponse = sendOwnershipResult(res, result);
    if (ownershipResponse) return ownershipResponse;

    return res.status(200).json({ event: result.event });
  } catch (error) {
    return next(error);
  }
}

export async function deleteEvent(req, res, next) {
  try {
    const result = await deleteOwnedEvent(req.params.id, req.user._id);
    const ownershipResponse = sendOwnershipResult(res, result);
    if (ownershipResponse) return ownershipResponse;

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}