// Messages for client errors raised by express.json().
const BODY_ERRORS = {
  "entity.parse.failed": "Request body is not valid JSON",
  "entity.too.large": "Note is too large",
};

export function notFound(req, res) {
  res.status(404).json({ error: "Not found" });
}

// Express recognizes error handlers by their four parameters.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status || err.statusCode;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ error: BODY_ERRORS[err.type] || "Bad request" });
  }

  // Details stay in the server log and never reach the client.
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
}
