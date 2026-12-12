import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { createAccessToken } from "../src/services/tokenService.js";
import Event from "../src/models/Event.js";
import User from "../src/models/User.js";

const testId = randomUUID();
const password = "CampusConnect-event-test-password";
let organizer;
let otherOrganizer;
let volunteer;
let organizerToken;
let otherOrganizerToken;
let volunteerToken;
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

before(async () => {
  await connectDatabase();

  [organizer, otherOrganizer, volunteer] = await User.create([
    {
      name: "Event Test Organizer",
      email: `event-owner-${testId}@example.test`,
      password,
      role: "organizer",
    },
    {
      name: "Other Test Organizer",
      email: `event-other-${testId}@example.test`,
      password,
      role: "organizer",
    },
    {
      name: "Event Test Volunteer",
      email: `event-volunteer-${testId}@example.test`,
      password,
      role: "volunteer",
    },
  ]);

  organizerToken = createAccessToken(organizer.id);
  otherOrganizerToken = createAccessToken(otherOrganizer.id);
  volunteerToken = createAccessToken(volunteer.id);

  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (organizer && otherOrganizer && volunteer) {
    await Event.deleteMany({
      organizer: { $in: [organizer._id, otherOrganizer._id, volunteer._id] },
    });
    await User.deleteMany({
      _id: { $in: [organizer._id, otherOrganizer._id, volunteer._id] },
    });
  }
  if (server) {
    server.close();
    await once(server, "close");
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("event reads, organizer ownership, validation, and access control", async () => {
  const unauthenticatedCreate = await request("/api/events", {
    method: "POST",
    body: {
      title: "Unauthenticated Event",
      description: "Should not be created",
      date: "2035-05-01T10:00:00.000Z",
      location: "Campus",
      capacity: 10,
    },
  });
  assert.equal(unauthenticatedCreate.status, 401);

  const volunteerCreate = await request("/api/events", {
    method: "POST",
    token: volunteerToken,
    body: {
      title: "Volunteer Event",
      description: "Volunteers cannot create events",
      date: "2035-05-01T10:00:00.000Z",
      location: "Campus",
      capacity: 10,
    },
  });
  assert.equal(volunteerCreate.status, 403);

  const invalidCreate = await request("/api/events", {
    method: "POST",
    token: organizerToken,
    body: {
      title: "Invalid Event",
      description: "Capacity must be valid",
      date: "not-a-date",
      location: "Campus",
      capacity: 0,
    },
  });
  assert.equal(invalidCreate.status, 400);

  const createResponse = await request("/api/events", {
    method: "POST",
    token: organizerToken,
    body: {
      title: "Campus Cleanup",
      description: "A volunteer event",
      date: "2035-05-01T10:00:00.000Z",
      location: "North Quad",
      capacity: 25,
      organizer: volunteer.id,
    },
  });
  assert.equal(createResponse.status, 201);
  const created = (await createResponse.json()).event;
  assert.equal(created.organizer, organizer.id);
  assert.equal(Object.hasOwn(created, "password"), false);

  const listResponse = await request("/api/events?status=upcoming&page=1&limit=5");
  assert.equal(listResponse.status, 200);
  const list = await listResponse.json();
  assert.equal(list.pagination.page, 1);
  assert.equal(list.pagination.limit, 5);
  assert.ok(Array.isArray(list.events));
  assert.ok(list.events.every((event) => event.status === "upcoming"));

  const detailResponse = await request(`/api/events/${created._id}`);
  assert.equal(detailResponse.status, 200);
  assert.equal((await detailResponse.json()).event._id, created._id);

  const invalidIdResponse = await request("/api/events/not-an-object-id");
  assert.equal(invalidIdResponse.status, 400);

  const missingId = new mongoose.Types.ObjectId().toString();
  const missingDetail = await request(`/api/events/${missingId}`);
  assert.equal(missingDetail.status, 404);

  const unauthorizedUpdate = await request(`/api/events/${created._id}`, {
    method: "PUT",
    body: { title: "No token" },
  });
  assert.equal(unauthorizedUpdate.status, 401);

  const nonOwnerUpdate = await request(`/api/events/${created._id}`, {
    method: "PUT",
    token: otherOrganizerToken,
    body: { title: "Should not change" },
  });
  assert.equal(nonOwnerUpdate.status, 403);

  const invalidUpdate = await request(`/api/events/${created._id}`, {
    method: "PUT",
    token: organizerToken,
    body: { capacity: 0 },
  });
  assert.equal(invalidUpdate.status, 400);

  const updateResponse = await request(`/api/events/${created._id}`, {
    method: "PUT",
    token: organizerToken,
    body: { title: "Updated Cleanup", organizer: volunteer.id },
  });
  assert.equal(updateResponse.status, 200);
  const updated = (await updateResponse.json()).event;
  assert.equal(updated.title, "Updated Cleanup");
  assert.equal(updated.organizer, organizer.id);

  const missingUpdate = await request(`/api/events/${missingId}`, {
    method: "PUT",
    token: organizerToken,
    body: { title: "Missing" },
  });
  assert.equal(missingUpdate.status, 404);

  const nonOwnerDelete = await request(`/api/events/${created._id}`, {
    method: "DELETE",
    token: otherOrganizerToken,
  });
  assert.equal(nonOwnerDelete.status, 403);

  const missingDelete = await request(`/api/events/${missingId}`, {
    method: "DELETE",
    token: organizerToken,
  });
  assert.equal(missingDelete.status, 404);

  const deleteResponse = await request(`/api/events/${created._id}`, {
    method: "DELETE",
    token: organizerToken,
  });
  assert.equal(deleteResponse.status, 204);

  const deletedDetail = await request(`/api/events/${created._id}`);
  assert.equal(deletedDetail.status, 404);
});