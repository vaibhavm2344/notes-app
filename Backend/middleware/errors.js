// An error whose message is safe to show to the client.
export class ApiError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// Messages for client errors raised by express.json().
const BODY_ERRORS = {
  "entity.parse.failed": "Request body is not valid JSON",
  "entity.too.large": "Request is too large",
};

const DATABASE_AWAY = /^(Mongo(ose)?)?(ServerSelection|Network|PoolCleared|NotConnected)\w*Error$/;

export function notFound(req, res) {
  res.status(404).json({ error: "Not found" });
}

// Express recognizes error handlers by their four parameters.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }

  const status = err.status || err.statusCode;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ error: BODY_ERRORS[err.type] || "Bad request" });
  }

  if (DATABASE_AWAY.test(err.name)) {
    console.error(`Database not reachable: ${err.name}`);
    return res.status(503).json({ error: "The database cannot be reached" });
  }

  // Details stay in the server log and never reach the client.
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
}
