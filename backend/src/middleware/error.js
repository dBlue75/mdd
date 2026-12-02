'use strict';

const logger = require('../utils/logger');

class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name       = 'AppError';
    this.statusCode = statusCode;
  }
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status  = err.statusCode || 500;
  // Only deliberate AppErrors and 4xx errors carry a user-safe message. Anything
  // else (database, library, bugs) is logged in full but never shown to the client.
  const safe    = err.name === 'AppError' || status < 500;
  const message = safe ? (err.message || 'Request failed') : 'Internal server error';

  if (status >= 500) {
    logger.error('Unhandled error', {
      error:  err.message,
      stack:  err.stack,
      path:   req.path,
      method: req.method,
    });
  }

  res.status(status).json({ error: message });
}

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

module.exports = { AppError, errorHandler, notFound };
