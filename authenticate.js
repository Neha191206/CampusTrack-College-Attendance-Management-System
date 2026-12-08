'use strict';
const { verifyAccessToken } = require('../utils/jwt');
const { error } = require('../utils/response');
const { query } = require('../config/db');

/**
 * Middleware: Verify JWT Bearer token and attach req.user
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 'Authentication required. Please provide a Bearer token.', 401);
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return error(res, 'Authentication token missing.', 401);
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (jwtErr) {
      if (jwtErr.name === 'TokenExpiredError') {
        return error(res, 'Access token has expired. Please refresh your token.', 401);
      }
      if (jwtErr.name === 'JsonWebTokenError') {
        return error(res, 'Invalid token. Please login again.', 401);
      }
      return error(res, 'Token verification failed.', 401);
    }

    if (decoded.type !== 'access') {
      return error(res, 'Invalid token type.', 401);
    }

    // Verify user still exists and is active
    const userResult = await query(
      `SELECT u.id, u.email, u.username, u.role, u.is_active, u.department_id,
              s.id AS student_id, f.id AS faculty_id
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       LEFT JOIN faculty f ON f.user_id = u.id
       WHERE u.id = $1`,
      [decoded.sub]
    );

    if (userResult.rows.length === 0) {
      return error(res, 'User not found.', 401);
    }

    const user = userResult.rows[0];
    if (!user.is_active) {
      return error(res, 'Your account has been deactivated. Contact administrator.', 403);
    }

    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      department_id: user.department_id,
      student_id: user.student_id,
      faculty_id: user.faculty_id,
    };

    next();
  } catch (err) {
    console.error('[Auth] Authentication error:', err.message);
    return error(res, 'Authentication failed.', 500);
  }
};

module.exports = authenticate;
