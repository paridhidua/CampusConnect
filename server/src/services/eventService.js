import Event from "../models/Event.js";

export async function listEvents({ status, page, limit }) {
  const filter = status ? { status } : {};
  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort({ date: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  return {
    events,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export function findEventById(id) {
  return Event.findById(id);
}

export function createEvent(eventData) {
  return Event.create(eventData);
}

export async function updateOwnedEvent(id, organizerId, eventData) {
  const event = await Event.findById(id);
  if (!event) return { result: "notFound" };
  if (String(event.organizer) !== String(organizerId)) {
    return { result: "forbidden" };
  }

  Object.assign(event, eventData);
  await event.save();
  return { result: "success", event };
}

export async function deleteOwnedEvent(id, organizerId) {
  const event = await Event.findById(id);
  if (!event) return { result: "notFound" };
  if (String(event.organizer) !== String(organizerId)) {
    return { result: "forbidden" };
  }

  await event.deleteOne();
  return { result: "success" };
}