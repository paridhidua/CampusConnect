import mongoose from "mongoose";
import Event from "../models/Event.js";
import Registration from "../models/Registration.js";

async function runTransaction(operation) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function countRegistered(eventId, session) {
  return Registration.countDocuments({
    event: eventId,
    status: "registered",
  }).session(session);
}

async function saveRegistrationCount(event, session) {
  event.registrationCount = await countRegistered(event._id, session);
  await event.save({ session });
}

export function listVolunteerRegistrations(volunteerId) {
  return Registration.find({ volunteer: volunteerId })
    .sort({ createdAt: -1 })
    .populate({
      path: "event",
      select: "title description date location capacity status",
    });
}

export async function registerVolunteerForEvent(eventId, volunteerId) {
  try {
    return await runTransaction(async (session) => {
      const event = await Event.findById(eventId)
        .select("+registrationCount")
        .session(session);
      if (!event) return { result: "eventNotFound" };
      if (event.status !== "upcoming") return { result: "unavailable" };

      let registration = await Registration.findOne({
        event: eventId,
        volunteer: volunteerId,
      }).session(session);
      if (registration && registration.status !== "cancelled") {
        return { result: "duplicate" };
      }

      const registeredCount = await countRegistered(eventId, session);
      if (registeredCount >= event.capacity) return { result: "full" };

      event.registrationCount = registeredCount + 1;
      await event.save({ session });

      if (registration) {
        registration.status = "registered";
        await registration.save({ session });
      } else {
        [registration] = await Registration.create(
          [{ event: eventId, volunteer: volunteerId, status: "registered" }],
          { session },
        );
      }

      return { result: "success", registration };
    });
  } catch (error) {
    if (error?.code === 11000) return { result: "duplicate" };
    throw error;
  }
}

export async function listEventParticipants(eventId, organizerId) {
  const event = await Event.findById(eventId);
  if (!event) return { result: "eventNotFound" };
  if (String(event.organizer) !== String(organizerId)) {
    return { result: "forbidden" };
  }

  const registrations = await Registration.find({ event: eventId })
    .sort({ createdAt: 1 })
    .populate({ path: "volunteer", select: "name email" });

  return {
    result: "success",
    event: {
      id: event.id,
      title: event.title,
    },
    registrations: registrations.map((registration) => ({
      id: registration.id,
      status: registration.status,
      createdAt: registration.createdAt,
      updatedAt: registration.updatedAt,
      volunteer: registration.volunteer
        ? {
            id: registration.volunteer.id,
            name: registration.volunteer.name,
            email: registration.volunteer.email,
          }
        : null,
    })),
  };
}

export async function cancelVolunteerRegistration(registrationId, volunteerId) {
  return runTransaction(async (session) => {
    const registration = await Registration.findOne({
      _id: registrationId,
      volunteer: volunteerId,
    }).session(session);
    if (!registration) return { result: "notFound" };

    if (registration.status !== "cancelled") {
      registration.status = "cancelled";
      await registration.save({ session });

      const event = await Event.findById(registration.event)
        .select("+registrationCount")
        .session(session);
      if (event) await saveRegistrationCount(event, session);
    }

    return { result: "success", registration };
  });
}

export async function updateRegistrationStatus(
  registrationId,
  organizerId,
  status,
) {
  return runTransaction(async (session) => {
    const registration = await Registration.findById(registrationId).session(session);
    if (!registration) return { result: "notFound" };

    const event = await Event.findById(registration.event)
      .select("+registrationCount")
      .session(session);
    if (!event) return { result: "notFound" };
    if (String(event.organizer) !== String(organizerId)) {
      return { result: "forbidden" };
    }
    if (registration.status === status) {
      return { result: "success", registration };
    }

    if (status === "registered" && registration.status !== "registered") {
      const registeredCount = await countRegistered(event._id, session);
      if (registeredCount >= event.capacity) return { result: "full" };
    }

    registration.status = status;
    await registration.save({ session });
    await saveRegistrationCount(event, session);

    return { result: "success", registration };
  });
}