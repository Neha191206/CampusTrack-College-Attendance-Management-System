'use strict';

/**
 * Centralized error handler middleware
 * Must be last middleware in Express chain
 */
const errorHandler = (err, req, res, next) => {
  const isDev = process.env.NODE_ENV === 'development';

  // Log the error
  console.error(`[Error] ${req.method} ${req.path}:`, err.message);
  if (isDev) {
    console.error(err.stack);
  }

  // PostgreSQL errors
  if (err.code) {
    switch (err.code) {
      case '23505': // unique_violation
        return res.status(409).json({
          success: false,
          message: 'A record with this information already exists.',
          details: isDev ? err.detail : undefined,
        });
      case '23503': // foreign_key_violation
        return res.status(400).json({
          success: false,
          message: 'Referenced resource does not exist.',
          details: isDev ? err.detail : undefined,
        });
      case '23502': // not_null_violation
        return res.status(400).json({
          success: false,
          message: `Required field is missing: ${err.column || 'unknown'}`,
          details: isDev ? err.detail : undefined,
        });
      case '42P01': // undefined_table
        return res.status(500).json({
          success: false,
          message: 'Database schema error. Please contact administrator.',
        });
      default:
        break;
    }
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, message: 'Token has expired.' });
  }

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: `File too large. Maximum size is ${(process.env.MAX_FILE_SIZE || 5242880) / 1024 / 1024}MB.`,
    });
  }

  // Custom application errors
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(isDev && err.details ? { details: err.details } : {}),
    });
  }

  // Syntax error (malformed JSON)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, message: 'Invalid JSON in request body.' });
  }

  // Default 500
  return res.status(500).json({
    success: false,
    message: 'An internal server error occurred.',
    ...(isDev ? { error: err.message, stack: err.stack } : {}),
  });
};

/**
 * Create a custom application error
 */
const createError = (message, statusCode = 500, details = null) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details) err.details = details;
  return err;
};

module.exports = errorHandler;
module.exports.createError = createError;
