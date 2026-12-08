'use strict';
const bcrypt = require('bcrypt');
const { query, withTransaction } = require('../config/db');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const { writeAuditLog } = require('../middleware/auditLogger');

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;

/**
 * List all users with filters and pagination
 */
const listUsers = async ({ filters = {}, page, limit, requestingUser }) => {
  const { role, is_active, search, department_id } = filters;
  const params = [];
  const conditions = [];
  let idx = 1;

  if (role) { conditions.push(`u.role = $${idx++}`); params.push(role); }
  if (is_active !== undefined && is_active !== '') {
    conditions.push(`u.is_active = $${idx++}`);
    params.push(is_active === 'true' || is_active === true);
  }
  if (department_id) { conditions.push(`u.department_id = $${idx++}`); params.push(department_id); }
  if (search) {
    conditions.push(`(u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR u.username ILIKE $${idx})`);
    params.push(`%${search}%`); idx++;
  }

  // HOD can only see users in their department
  if (requestingUser.role === 'hod') {
    conditions.push(`u.department_id = $${idx++}`);
    params.push(requestingUser.department_id);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(`SELECT COUNT(*) FROM users u ${where}`, params);
  const total = parseInt(countResult.rows[0].count, 10);

  const dataParams = [...params, limit, (page - 1) * limit];
  const result = await query(
    `SELECT u.id, u.email, u.username, u.first_name, u.last_name, u.role, u.phone,
            u.is_active, u.created_at, u.department_id, d.name AS department_name
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     ${where}
     ORDER BY u.created_at DESC
     LIMIT $${idx++} OFFSET $${idx++}`,
    dataParams
  );

  return { data: result.rows, total };
};

/**
 * Create a new user
 */
const createUser = async (userData, requestingUser) => {
  const { email, username, password, first_name, last_name, role, phone, department_id } = userData;

  // Check duplicate email/username
  const existing = await query(
    `SELECT id FROM users WHERE email = $1 OR username = $2`,
    [email, username]
  );
  if (existing.rows.length > 0) {
    const err = new Error('A user with this email or username already exists.');
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const result = await query(
    `INSERT INTO users (email, username, password_hash, first_name, last_name, role, phone, department_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, email, username, first_name, last_name, role, phone, department_id, is_active, created_at`,
    [email, username, passwordHash, first_name, last_name, role, phone || null, department_id || null]
  );

  await writeAuditLog({
    userId: requestingUser.id,
    action: 'CREATE_USER',
    entityType: 'user',
    entityId: result.rows[0].id,
    details: { email, role, department_id },
  });

  return result.rows[0];
};

/**
 * Get user by ID
 */
const getUserById = async (userId, requestingUser) => {
  // HOD can only see users in their department
  let deptCondition = '';
  const params = [userId];
  if (requestingUser.role === 'hod') {
    deptCondition = `AND u.department_id = $2`;
    params.push(requestingUser.department_id);
  }

  const result = await query(
    `SELECT u.id, u.email, u.username, u.first_name, u.last_name, u.role, u.phone,
            u.profile_photo, u.is_active, u.created_at, u.updated_at, u.department_id,
            d.name AS department_name,
            s.id AS student_id, s.roll_number, s.enrollment_number,
            f.id AS faculty_id, f.employee_id, f.designation
     FROM users u
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN students s ON s.user_id = u.id
     LEFT JOIN faculty f ON f.user_id = u.id
     WHERE u.id = $1 ${deptCondition}`,
    params
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  return result.rows[0];
};

/**
 * Update user
 */
const updateUser = async (userId, updateData, requestingUser) => {
  const { first_name, last_name, phone, role, department_id, profile_photo } = updateData;
  const updates = [];
  const params = [];
  let idx = 1;

  if (first_name !== undefined) { updates.push(`first_name = $${idx++}`); params.push(first_name); }
  if (last_name !== undefined) { updates.push(`last_name = $${idx++}`); params.push(last_name); }
  if (phone !== undefined) { updates.push(`phone = $${idx++}`); params.push(phone); }
  if (role !== undefined && requestingUser.role === 'admin') {
    updates.push(`role = $${idx++}`); params.push(role);
  }
  if (department_id !== undefined && requestingUser.role === 'admin') {
    updates.push(`department_id = $${idx++}`); params.push(department_id);
  }
  if (profile_photo !== undefined) { updates.push(`profile_photo = $${idx++}`); params.push(profile_photo); }

  if (updates.length === 0) {
    const err = new Error('No valid fields to update.');
    err.statusCode = 400;
    throw err;
  }

  updates.push(`updated_at = NOW()`);
  params.push(userId);

  const result = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING id, email, username, first_name, last_name, role, phone, department_id, is_active, updated_at`,
    params
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  await writeAuditLog({
    userId: requestingUser.id,
    action: 'UPDATE_USER',
    entityType: 'user',
    entityId: userId,
    details: { updatedFields: Object.keys(updateData) },
  });

  return result.rows[0];
};

/**
 * Toggle user active status
 */
const toggleUserActive = async (userId, requestingUser) => {
  const result = await query(
    `UPDATE users SET is_active = NOT is_active, updated_at = NOW()
     WHERE id = $1 RETURNING id, email, is_active`,
    [userId]
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  const user = result.rows[0];

  await writeAuditLog({
    userId: requestingUser.id,
    action: user.is_active ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    entityType: 'user',
    entityId: userId,
  });

  return user;
};

/**
 * Admin reset user password
 */
const adminResetPassword = async (userId, newPassword, requestingUser) => {
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  const result = await query(
    `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2 RETURNING id, email`,
    [passwordHash, userId]
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  // Revoke all refresh tokens
  await query(
    `UPDATE refresh_tokens SET is_revoked = TRUE, revoked_at = NOW() WHERE user_id = $1`,
    [userId]
  );

  await writeAuditLog({
    userId: requestingUser.id,
    action: 'ADMIN_RESET_PASSWORD',
    entityType: 'user',
    entityId: userId,
  });

  return result.rows[0];
};

/**
 * Soft delete user (deactivate)
 */
const deleteUser = async (userId, requestingUser) => {
  const result = await query(
    `UPDATE users SET is_active = FALSE, deleted_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND id != $2 RETURNING id, email`,
    [userId, requestingUser.id]
  );

  if (result.rows.length === 0) {
    const err = new Error('User not found or cannot delete yourself.');
    err.statusCode = 404;
    throw err;
  }

  await writeAuditLog({
    userId: requestingUser.id,
    action: 'DELETE_USER',
    entityType: 'user',
    entityId: userId,
  });

  return result.rows[0];
};

module.exports = { listUsers, createUser, getUserById, updateUser, toggleUserActive, adminResetPassword, deleteUser };
