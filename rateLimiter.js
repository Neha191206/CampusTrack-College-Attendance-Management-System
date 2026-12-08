'use strict';
const rateLimit = require('express-rate-limit');

const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000; // 15 minutes
const generalMax = parseInt(process.env.RATE_LIMIT_MAX, 10) || 100;
const authMax = parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || 10;

/**
 * General API rate limiter
 */
const generalLimiter = rateLimit({
  windowMs,
  max: generalMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: `Too many requests. Please try again after ${windowMs / 60000} minutes.`,
  },
  skip: (req) => process.env.NODE_ENV === 'test',
});

/**
 * Strict rate limiter for authentication routes
 */
const authLimiter = rateLimit({
  windowMs,
  max: authMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: `Too many authentication attempts. Please try again after ${windowMs / 60000} minutes.`,
  },
  skip: (req) => process.env.NODE_ENV === 'test',
});

/**
 * Very strict limiter for password reset (prevent abuse)
 */
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset attempts. Please try again after 1 hour.',
  },
  skip: (req) => process.env.NODE_ENV === 'test',
});

module.exports = { generalLimiter, authLimiter, passwordResetLimiter };
