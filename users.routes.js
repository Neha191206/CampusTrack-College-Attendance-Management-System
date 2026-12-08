'use strict';
const { Router } = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/users.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');

const router = Router();
router.use(authenticate);

// GET /api/users
router.get('/', authorize('admin', 'hod', 'principal'), controller.listUsers);

// POST /api/users
router.post(
  '/',
  authorize('admin'),
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required.'),
    body('username').isLength({ min: 3 }).trim().withMessage('Username must be at least 3 chars.'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 chars.'),
    body('first_name').notEmpty().trim().withMessage('First name required.'),
    body('last_name').notEmpty().trim().withMessage('Last name required.'),
    body('role').isIn(['admin', 'hod', 'faculty', 'student', 'principal']).withMessage('Invalid role.'),
  ],
  validate,
  controller.createUser
);

// GET /api/users/:id
router.get('/:id', authorize('admin', 'hod', 'principal'), controller.getUserById);

// PATCH /api/users/:id
router.patch('/:id', authorize('admin', 'hod'), controller.updateUser);

// PATCH /api/users/:id/toggle-active
router.patch('/:id/toggle-active', authorize('admin'), controller.toggleUserActive);

// PATCH /api/users/:id/reset-password
router.patch('/:id/reset-password', authorize('admin'), controller.adminResetPassword);

// DELETE /api/users/:id
router.delete('/:id', authorize('admin'), controller.deleteUser);

module.exports = router;
