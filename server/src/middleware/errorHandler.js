export function notFoundHandler(_req, res) {
  return res.status(404).json({ error: { message: "Route not found." } });
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error?.statusCode)
    ? error.statusCode
    : Number.isInteger(error?.status)
      ? error.status
      : 500;
  const message =
    error?.type === "entity.parse.failed"
      ? "Invalid JSON request body."
      : status < 500
        ? error.message
        : "Internal server error.";

  if (status >= 500) {
    console.error(`Request failed (${error?.name ?? "UnknownError"}).`);
  }

  return res.status(status).json({ error: { message } });
}