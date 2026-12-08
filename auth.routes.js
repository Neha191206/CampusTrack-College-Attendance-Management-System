'use strict';
const { Router } = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { authLimiter, passwordResetLimiter } = require('../middleware/rateLimiter');

const router = Router();

// POST /api/auth/login
router.post(
  '/login',
  authLimiter,
  [
    body('email').optional().isEmail().normalizeEmail().withMessage('Valid email required.'),
    body('username').optional().isString().trim().notEmpty().withMessage('Username cannot be empty.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  controller.login
);

// POST /api/auth/logout
router.post('/logout', authenticate, controller.logout);

// POST /api/auth/refresh
router.post(
  '/refresh',
  [body('refreshToken').notEmpty().withMessage('Refresh token is required.')],
  validate,
  controller.refreshToken
);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  passwordResetLimiter,
  [body('email').isEmail().normalizeEmail().withMessage('Valid email is required.')],
  validate,
  controller.forgotPassword
);

// POST /api/auth/reset-password
router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Reset token is required.'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters.')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain uppercase, lowercase, and number.'),
  ],
  validate,
  controller.resetPassword
);

// GET /api/auth/me
router.get('/me', authenticate, controller.getMe);

// PATCH /api/auth/change-password
router.patch(
  '/change-password',
  authenticate,
  [
    body('oldPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters.')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('New password must contain uppercase, lowercase, and number.'),
  ],
  validate,
  controller.changePassword
);

module.exports = router;
