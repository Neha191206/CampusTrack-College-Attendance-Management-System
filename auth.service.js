'use strict';
const bcrypt = require('bcrypt');
const { query, withTransaction } = require('../config/db');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, generateResetToken } = require('../utils/jwt');
const { writeAuditLog } = require('../middleware/auditLogger');

/**
 * Authenticate user with email/username and password
 */
const login = async ({ identifier, password, ipAddress, userAgent }) => {
  const userResult = await query(
    `SELECT u.id, u.email, u.username, u.password_hash, u.role, u.is_active, u.department_id,
            u.first_name, u.last_name,
            s.id AS student_id, f.id AS faculty_id
     FROM users u
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN faculty f ON f.user_id = u.id
     WHERE (u.email = $1 OR u.username = $1)`,
    [identifier]
  );

  if (userResult.rows.length === 0) {
    const err = new Error('Invalid credentials.');
    err.statusCode = 401;
    throw err;
  }

  const user = userResult.rows[0];

  if (!user.is_active) {
    const err = new Error('Account is deactivated. Contact administrator.');
    err.statusCode = 403;
    throw err;
  }

  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch) {
    const err = new Error('Invalid credentials.');
    err.statusCode = 401;
    throw err;
  }

  const tokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    department_id: user.department_id,
    student_id: user.student_id,
    faculty_id: user.faculty_id,
  };

  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken(tokenPayload);

  // Store refresh token in DB
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  await query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)`,
    [user.id, refreshToken, expiresAt]
  );

  await writeAuditLog({
    userId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    details: { method: 'password' },
    ipAddress,
    userAgent,
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role,
      departmentId: user.department_id,
      studentId: user.student_id,
      facultyId: user.faculty_id,
    },
  };
};

/**
 * Logout user by invalidating refresh token
 */
const logout = async ({ userId, refreshToken, ipAddress, userAgent }) => {
  if (refreshToken) {
    await query(
      `UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = NOW() WHERE token = $1 AND user_id = $2`,
      [refreshToken, userId]
    );
  } else {
    // Revoke all refresh tokens for user
    await query(
      `UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = NOW() WHERE user_id = $1 AND is_revoked = FALSE`,
      [userId]
    );
  }

  await writeAuditLog({
    userId,
    action: 'LOGOUT',
    entityType: 'user',
    entityId: userId,
    ipAddress,
    userAgent,
  });
};

/**
 * Refresh access token using a valid refresh token
 */
const refreshAccessToken = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    const err = new Error('Invalid or expired refresh token.');
    err.statusCode = 401;
    throw err;
  }

  // Check token is in DB and not revoked
  const tokenResult = await query(
    `SELECT rt.id, rt.user_id, rt.is_revoked, rt.expires_at,
            u.id, u.email, u.username, u.role, u.is_active, u.department_id,
            s.id AS student_id, f.id AS faculty_id
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN faculty f ON f.user_id = u.id
     WHERE rt.token = $1`,
    [refreshToken]
  );

  if (tokenResult.rows.length === 0) {
    const err = new Error('Refresh token not found.');
    err.statusCode = 401;
    throw err;
  }

  const tokenRow = tokenResult.rows[0];
  if (tokenRow.is_revoked) {
    const err = new Error('Refresh token has been revoked.');
    err.statusCode = 401;
    throw err;
  }

  if (new Date(tokenRow.expires_at) < new Date()) {
    const err = new Error('Refresh token has expired.');
    err.statusCode = 401;
    throw err;
  }

  const user = tokenRow;
  const newAccessToken = generateAccessToken({
    id: user.user_id,
    email: user.email,
    role: user.role,
    department_id: user.department_id,
    student_id: user.student_id,
    faculty_id: user.faculty_id,
  });

  return { accessToken: newAccessToken };
};

/**
 * Initiate password reset - generate and store reset token
 */
const forgotPassword = async (email) => {
  const userResult = await query(
    `SELECT id, email, first_name FROM users WHERE email = $1 AND is_active = TRUE`,
    [email]
  );

  // Don't reveal if user exists
  if (userResult.rows.length === 0) {
    return { message: 'If this email exists, a reset link has been sent.' };
  }

  const user = userResult.rows[0];
  const resetToken = generateResetToken();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour

  await query(
    `UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3`,
    [resetToken, expiresAt, user.id]
  );

  // In production, send email. In dev, log the token.
  console.log(`[Auth] Password reset token for ${email}: ${resetToken}`);
  console.log(`[Auth] Reset expires at: ${expiresAt.toISOString()}`);

  return {
    message: 'If this email exists, a reset link has been sent.',
    ...(process.env.NODE_ENV === 'development' ? { resetToken, resetTokenExpires: expiresAt } : {}),
  };
};

/**
 * Reset password using reset token
 */
const resetPassword = async (token, newPassword) => {
  const userResult = await query(
    `SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > NOW() AND is_active = TRUE`,
    [token]
  );

  if (userResult.rows.length === 0) {
    const err = new Error('Invalid or expired reset token.');
    err.statusCode = 400;
    throw err;
  }

  const userId = userResult.rows[0].id;
  const rounds = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;
  const passwordHash = await bcrypt.hash(newPassword, rounds);

  await query(
    `UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, updated_at = NOW()
     WHERE id = $2`,
    [passwordHash, userId]
  );

  // Revoke all refresh tokens
  await query(
    `UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = NOW() WHERE user_id = $1`,
    [userId]
  );

  await writeAuditLog({
    userId,
    action: 'PASSWORD_RESET',
    entityType: 'user',
    entityId: userId,
    details: { method: 'token' },
  });

  return { message: 'Password has been reset successfully.' };
};

/**
 * Change password for authenticated user
 */
const changePassword = async (userId, oldPassword, newPassword, ipAddress, userAgent) => {
  const userResult = await query(
    `SELECT id, password_hash FROM users WHERE id = $1`,
    [userId]
  );

  if (userResult.rows.length === 0) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  const user = userResult.rows[0];
  const passwordMatch = await bcrypt.compare(oldPassword, user.password_hash);
  if (!passwordMatch) {
    const err = new Error('Current password is incorrect.');
    err.statusCode = 400;
    throw err;
  }

  const rounds = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;
  const passwordHash = await bcrypt.hash(newPassword, rounds);

  await query(
    `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
    [passwordHash, userId]
  );

  // Revoke all refresh tokens to force re-login
  await query(
    `UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = NOW() WHERE user_id = $1`,
    [userId]
  );

  await writeAuditLog({
    userId,
    action: 'PASSWORD_CHANGE',
    entityType: 'user',
    entityId: userId,
    ipAddress,
    userAgent,
  });

  return { message: 'Password changed successfully. Please login again.' };
};

/**
 * Get current user profile
 */
const getMe = async (userId) => {
  const result = await query(
    `SELECT u.id, u.email, u.username, u.first_name, u.last_name, u.role,
            u.phone, u.profile_photo, u.is_active, u.created_at, u.department_id,
            d.name AS department_name,
            s.id AS student_id, s.roll_number, s.enrollment_number,
            f.id AS faculty_id, f.employee_id, f.designation
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN faculty f ON f.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  return result.rows[0];
};

module.exports = { login, logout, refreshAccessToken, forgotPassword, resetPassword, changePassword, getMe };
