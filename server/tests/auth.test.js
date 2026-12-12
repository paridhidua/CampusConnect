import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import User from "../src/models/User.js";

const email = `campusconnect-auth-${randomUUID()}@example.test`;
const password = "Valid-test-password-2026";
let server;
let baseUrl;

before(async () => {
  await connectDatabase();
  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await User.deleteOne({ email });
  }
  if (server) {
    server.close();
    await once(server, "close");
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test("registration, duplicate protection, login, and authenticated profile", async () => {
  const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Campus Test Volunteer",
      email: email.toUpperCase(),
      password,
      role: "organizer",
    }),
  });
  assert.equal(registrationResponse.status, 201);

  const registration = await registrationResponse.json();
  assert.equal(registration.user.email, email);
  assert.equal(registration.user.role, "volunteer");
  assert.equal(Object.hasOwn(registration.user, "password"), false);

  const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Another Name", email, password }),
  });
  assert.equal(duplicateResponse.status, 409);

  const invalidPasswordResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "wrong-password" }),
  });
  assert.equal(invalidPasswordResponse.status, 401);
  const invalidPassword = await invalidPasswordResponse.json();

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: email.toUpperCase(), password }),
  });
  assert.equal(loginResponse.status, 200);
  const login = await loginResponse.json();
  assert.equal(typeof login.token, "string");
  assert.equal(Object.hasOwn(login.user, "password"), false);

  const missingTokenResponse = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(missingTokenResponse.status, 401);

  const invalidTokenResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { authorization: "Bearer invalid.token.value" },
  });
  assert.equal(invalidTokenResponse.status, 401);

  const profileResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { authorization: `Bearer ${login.token}` },
  });
  assert.equal(profileResponse.status, 200);
  const profile = await profileResponse.json();
  assert.equal(profile.user.email, email);
  assert.equal(profile.user.role, "volunteer");
  assert.equal(Object.hasOwn(profile.user, "password"), false);

  assert.equal(invalidPassword.error.message, "Invalid email or password.");
});