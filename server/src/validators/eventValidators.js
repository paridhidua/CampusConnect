const eventStatuses = ["upcoming", "ongoing", "completed", "cancelled"];
const editableFields = [
  "title",
  "description",
  "date",
  "location",
  "capacity",
  "status",
];

function sendValidationError(res, message) {
  return res.status(400).json({ error: { message } });
}

function isObjectBody(body) {
  return body !== null && typeof body === "object" && !Array.isArray(body);
}

function parsePositiveInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    return null;
  }
  return parsed;
}

export function validateEventListQuery(req, res, next) {
  const { status } = req.query;
  if (status !== undefined && !eventStatuses.includes(status)) {
    return sendValidationError(res, "Invalid event status filter.");
  }

  const page = parsePositiveInteger(req.query.page, 1, 100000);
  const limit = parsePositiveInteger(req.query.limit, 20, 100);
  if (page === null || limit === null) {
    return sendValidationError(
      res,
      "Page must be between 1 and 100000; limit must be between 1 and 100.",
    );
  }

  req.eventListOptions = { status, page, limit };
  return next();
}

export function validateEventId(req, res, next) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    return sendValidationError(res, "Event ID must be a valid ObjectId.");
  }
  return next();
}

function validateEventFields(body, { requireAll }) {
  if (!isObjectBody(body)) return { error: "Request body must be a JSON object." };

  const values = {};
  for (const field of editableFields) {
    if (Object.hasOwn(body, field)) values[field] = body[field];
  }

  const requiredFields = ["title", "description", "date", "location", "capacity"];
  if (requireAll) {
    for (const field of requiredFields) {
      if (!Object.hasOwn(values, field)) {
        return { error: `${field} is required.` };
      }
    }
  }
  if (!requireAll && Object.keys(values).length === 0) {
    return { error: "At least one editable event field is required." };
  }

  for (const field of ["title", "description", "location"]) {
    if (!Object.hasOwn(values, field)) continue;
    if (typeof values[field] !== "string" || !values[field].trim()) {
      return { error: `${field} must be a non-empty string.` };
    }
    values[field] = values[field].trim();
  }

  if (typeof values.title === "string" && values.title.length > 160) {
    return { error: "Title must be 160 characters or fewer." };
  }
  if (typeof values.description === "string" && values.description.length > 5000) {
    return { error: "Description must be 5000 characters or fewer." };
  }
  if (typeof values.location === "string" && values.location.length > 250) {
    return { error: "Location must be 250 characters or fewer." };
  }

  if (Object.hasOwn(values, "date")) {
    if (typeof values.date !== "string" || !values.date.trim()) {
      return { error: "Date must be a valid date string." };
    }
    const date = new Date(values.date);
    if (!Number.isFinite(date.getTime())) {
      return { error: "Date must be a valid date string." };
    }
    values.date = date;
  }

  if (Object.hasOwn(values, "capacity")) {
    if (!Number.isInteger(values.capacity) || values.capacity < 1) {
      return { error: "Capacity must be a positive whole number." };
    }
  }

  if (Object.hasOwn(values, "status") && !eventStatuses.includes(values.status)) {
    return { error: "Status must be upcoming, ongoing, completed, or cancelled." };
  }

  return { value: values };
}

export function validateCreateEvent(req, res, next) {
  const result = validateEventFields(req.body, { requireAll: true });
  if (result.error) return sendValidationError(res, result.error);

  req.eventInput = result.value;
  return next();
}

export function validateUpdateEvent(req, res, next) {
  const result = validateEventFields(req.body, { requireAll: false });
  if (result.error) return sendValidationError(res, result.error);

  req.eventInput = result.value;
  return next();
}