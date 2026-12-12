const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isObjectBody(body) {
  return body !== null && typeof body === "object" && !Array.isArray(body);
}

export function validateRegistrationInput(body) {
  if (!isObjectBody(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body.password;

  if (!name || !email || typeof password !== "string" || !password) {
    return { error: "Name, email, and password are required." };
  }
  if (name.length > 100) {
    return { error: "Name must be 100 characters or fewer." };
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: "A valid email address is required." };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "Password must be between 8 and 128 characters." };
  }

  return { value: { name, email, password } };
}

export function validateLoginInput(body) {
  if (!isObjectBody(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body.password;

  if (!email || typeof password !== "string" || !password) {
    return { error: "Email and password are required." };
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return { error: "A valid email address is required." };
  }
  if (password.length > 128) {
    return { error: "Invalid credentials." };
  }

  return { value: { email, password } };
}