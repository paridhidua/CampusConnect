import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import Event from "../src/models/Event.js";
import Registration from "../src/models/Registration.js";
import User from "../src/models/User.js";
import { createAccessToken } from "../src/services/tokenService.js";

const testId = randomUUID();
const password = "CampusConnect-registration-test-password";
const userEmails = [
  `registration-owner-${testId}@example.test`,
  `registration-other-owner-${testId}@example.test`,
  `registration-volunteer-one-${testId}@example.test`,
  `registration-volunteer-two-${testId}@example.test`,
];
let organizer;
let otherOrganizer;
let volunteerOne;
let volunteerTwo;
let openEvent;
let fullEvent;
let closedEvent;
let concurrentEvent;
let fullRegistration;
let waitlistedRegistration;
let organizerToken;
let otherOrganizerToken;
let volunteerOneToken;
let volunteerTwoToken;
let server;
let baseUrl;

async function request(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function eventInput(organizerId, overrides = {}) {
  return {
    title: "Registration Test Event",
    description: "Test event for volunteer registrations.",
    date: "2035-05-01T10:00:00.000Z",
    location: "Campus",
    organizer: organizerId,
    capacity: 5,
    ...overrides,
  };
}

before(async () => {
  await connectDatabase();

  [organizer, otherOrganizer, volunteerOne, volunteerTwo] = await User.create([
    {
      name: "Registration Test Organizer",
      email: userEmails[0],
      password,
      role: "organizer",
    },
    {
      name: "Other Registration Organizer",
      email: userEmails[1],
      password,
      role: "organizer",
    },
    {
      name: "Registration Volunteer One",
      email: userEmails[2],
      password,
      role: "volunteer",
    },
    {
      name: "Registration Volunteer Two",
      email: userEmails[3],
      password,
      role: "volunteer",
    },
  ]);

  [openEvent, fullEvent, closedEvent, concurrentEvent] = await Event.create([
    eventInput(organizer._id, { capacity: 5 }),
    eventInput(organizer._id, { capacity: 1, registrationCount: 1 }),
    eventInput(organizer._id, { status: "cancelled" }),
    eventInput(organizer._id, { capacity: 1 }),
  ]);

  [fullRegistration, waitlistedRegistration] = await Registration.create([
    {
      event: fullEvent._id,
      volunteer: volunteerTwo._id,
      status: "registered",
    },
    {
      event: fullEvent._id,
      volunteer: volunteerOne._id,
      status: "waitlisted",
    },
  ]);

  organizerToken = createAccessToken(organizer.id);
  otherOrganizerToken = createAccessToken(otherOrganizer.id);
  volunteerOneToken = createAccessToken(volunteerOne.id);
  volunteerTwoToken = createAccessToken(volunteerTwo.id);

  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  const eventIds = [openEvent, fullEvent, closedEvent, concurrentEvent]
    .filter(Boolean)
    .map((event) => event._id);
  const userIds = [organizer, otherOrganizer, volunteerOne, volunteerTwo]
    .filter(Boolean)
    .map((user) => user._id);

  if (mongoose.connection.readyState === 1) {
    if (eventIds.length) {
      await Registration.deleteMany({ event: { $in: eventIds } });
      await Event.deleteMany({ _id: { $in: eventIds } });
    }
    if (userIds.length) {
      await User.deleteMany({ _id: { $in: userIds } });
    } else {
      await User.deleteMany({ email: { $in: userEmails } });
    }
  }
  if (server) {
    server.close();
    await once(server, "close");
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("volunteer registrations, organizer management, and capacity enforcement", async () => {
  const invalidEventIdResponse = await request("/api/events/not-an-object-id/register", {
    method: "POST",
    token: volunteerOneToken,
  });
  assert.equal(invalidEventIdResponse.status, 400);

  const missingEventId = new mongoose.Types.ObjectId().toString();
  const missingEventResponse = await request(`/api/events/${missingEventId}/register`, {
    method: "POST",
    token: volunteerOneToken,
  });
  assert.equal(missingEventResponse.status, 404);

  const closedEventResponse = await request(`/api/events/${closedEvent._id}/register`, {
    method: "POST",
    token: volunteerOneToken,
  });
  assert.equal(closedEventResponse.status, 409);

  const registrationResponse = await request(`/api/events/${openEvent._id}/register`, {
    method: "POST",
    token: volunteerOneToken,
    body: { volunteer: volunteerTwo.id, event: fullEvent.id },
  });
  assert.equal(registrationResponse.status, 201);
  const createdRegistration = (await registrationResponse.json()).registration;
  assert.equal(createdRegistration.event, openEvent.id);
  assert.equal(createdRegistration.volunteer, volunteerOne.id);
  assert.equal(createdRegistration.status, "registered");

  const duplicateResponse = await request(`/api/events/${openEvent._id}/register`, {
    method: "POST",
    token: volunteerOneToken,
  });
  assert.equal(duplicateResponse.status, 409);

  const fullEventResponse = await request(`/api/events/${fullEvent._id}/register`, {
    method: "POST",
    token: volunteerOneToken,
  });
  assert.equal(fullEventResponse.status, 409);

  const myRegistrationsResponse = await request("/api/registrations/me", {
    token: volunteerOneToken,
  });
  assert.equal(myRegistrationsResponse.status, 200);
  const myRegistrations = (await myRegistrationsResponse.json()).registrations;
  assert.ok(myRegistrations.length > 0);
  assert.ok(myRegistrations.every((registration) => registration.volunteer === volunteerOne.id));
  assert.equal(
    myRegistrations.some((registration) => registration._id === fullRegistration.id),
    false,
  );
  assert.equal(Object.hasOwn(myRegistrations[0].event, "registrationCount"), false);

  const otherRegistrationCancellation = await request(
    `/api/registrations/${fullRegistration._id}`,
    { method: "DELETE", token: volunteerOneToken },
  );
  assert.equal(otherRegistrationCancellation.status, 404);

  const invalidRegistrationId = await request("/api/registrations/invalid-id", {
    method: "DELETE",
    token: volunteerOneToken,
  });
  assert.equal(invalidRegistrationId.status, 400);

  const cancellationResponse = await request(
    `/api/registrations/${createdRegistration._id}`,
    { method: "DELETE", token: volunteerOneToken },
  );
  assert.equal(cancellationResponse.status, 200);
  assert.equal((await cancellationResponse.json()).registration.status, "cancelled");

  const participantsResponse = await request(`/api/events/${openEvent._id}/registrations`, {
    token: organizerToken,
  });
  assert.equal(participantsResponse.status, 200);
  const participants = (await participantsResponse.json()).registrations;
  const participant = participants.find((entry) => entry.id === createdRegistration._id);
  assert.equal(participant.status, "cancelled");
  assert.deepEqual(Object.keys(participant.volunteer).sort(), ["email", "id", "name"]);

  const otherOrganizerParticipants = await request(
    `/api/events/${openEvent._id}/registrations`,
    { token: otherOrganizerToken },
  );
  assert.equal(otherOrganizerParticipants.status, 403);

  const missingParticipants = await request(
    `/api/events/${missingEventId}/registrations`,
    { token: organizerToken },
  );
  assert.equal(missingParticipants.status, 404);

  const invalidStatusResponse = await request(
    `/api/registrations/${createdRegistration._id}/status`,
    {
      method: "PATCH",
      token: organizerToken,
      body: { status: "not-a-status" },
    },
  );
  assert.equal(invalidStatusResponse.status, 400);

  const otherOrganizerStatusResponse = await request(
    `/api/registrations/${createdRegistration._id}/status`,
    {
      method: "PATCH",
      token: otherOrganizerToken,
      body: { status: "registered" },
    },
  );
  assert.equal(otherOrganizerStatusResponse.status, 403);

  const statusUpdateResponse = await request(
    `/api/registrations/${createdRegistration._id}/status`,
    {
      method: "PATCH",
      token: organizerToken,
      body: {
        status: "registered",
        event: fullEvent.id,
        volunteer: volunteerTwo.id,
      },
    },
  );
  assert.equal(statusUpdateResponse.status, 200);
  const statusUpdatedRegistration = (await statusUpdateResponse.json()).registration;
  assert.equal(statusUpdatedRegistration.event, openEvent.id);
  assert.equal(statusUpdatedRegistration.volunteer, volunteerOne.id);
  assert.equal(statusUpdatedRegistration.status, "registered");

  const fullStatusUpdate = await request(
    `/api/registrations/${waitlistedRegistration._id}/status`,
    {
      method: "PATCH",
      token: organizerToken,
      body: { status: "registered" },
    },
  );
  assert.equal(fullStatusUpdate.status, 409);

  const missingRegistrationStatus = await request(
    `/api/registrations/${missingEventId}/status`,
    {
      method: "PATCH",
      token: organizerToken,
      body: { status: "cancelled" },
    },
  );
  assert.equal(missingRegistrationStatus.status, 404);

  const concurrentResponses = await Promise.all([
    request(`/api/events/${concurrentEvent._id}/register`, {
      method: "POST",
      token: volunteerOneToken,
    }),
    request(`/api/events/${concurrentEvent._id}/register`, {
      method: "POST",
      token: volunteerTwoToken,
    }),
  ]);
  assert.deepEqual(
    concurrentResponses.map((response) => response.status).sort(),
    [201, 409],
  );

  const concurrentCount = await Registration.countDocuments({
    event: concurrentEvent._id,
    status: "registered",
  });
  assert.equal(concurrentCount, 1);
  const concurrentEventAfter = await Event.findById(concurrentEvent._id)
    .select("+registrationCount");
  assert.equal(concurrentEventAfter.registrationCount, 1);
});
