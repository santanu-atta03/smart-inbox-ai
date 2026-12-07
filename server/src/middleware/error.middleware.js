import { env } from '../config/env.js';
import { logger } from '../utils/logger.util.js';

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for field: ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `Duplicate value for ${duplicateField}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  logger.error(message, {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    stack: env.nodeEnv === 'development' ? err.stack : undefined,
  });

  return res.status(statusCode).json({
    success: false,
    error: message,
    ...(env.nodeEnv === 'development' && { stack: err.stack }),
  });
};