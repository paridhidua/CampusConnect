import { setServers } from "node:dns";
import mongoose from "mongoose";

function redactSensitiveDetails(message, uri) {
  let safeMessage = message;

  if (uri) {
    safeMessage = safeMessage.replaceAll(uri, "[REDACTED_MONGODB_URI]");
  }

  return safeMessage
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, "[REDACTED_MONGODB_URI]")
    .replace(
      /\b(password|passwd|pwd|username|user|token|secret|credential)\s*([=:])\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi,
      "$1$2[REDACTED]",
    );
}

function formatConnectionError(error, uri) {
  const details = [];
  const seen = new Set();
  let current = error;

  while (current && details.length < 5 && !seen.has(current)) {
    seen.add(current);

    const name =
      typeof current.name === "string" && current.name
        ? current.name
        : "UnknownError";
    const message =
      typeof current.message === "string"
        ? current.message
        : typeof current === "string"
          ? current
          : "An unknown connection error occurred.";

    details.push(`${name}: ${redactSensitiveDetails(message, uri)}`);
    current = current.cause;
  }

  return details.join("; caused by ");
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured; server startup aborted.");
  }

  try {
    setServers(["8.8.8.8", "1.1.1.1"]);
    await mongoose.connect(uri);
    console.log("MongoDB connected successfully.");
  } catch (error) {
    throw new Error(
      `MongoDB connection failed: ${formatConnectionError(error, uri)}`,
    );
  }
}