'use strict';
const { query } = require('../config/db');
const { success, paginated, created } = require('../utils/response');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listDepartments = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const search = req.query.search;
    const params = [];
    let where = '';
    if (search) { where = `WHERE d.name ILIKE $1 OR d.code ILIKE $1`; params.push(`%${search}%`); }

    const countResult = await query(`SELECT COUNT(*) FROM departments d ${where}`, params);
    const total = parseInt(countResult.rows[0].count, 10);

    const dataParams = [...params, limit, (page - 1) * limit];
    const idx = params.length + 1;
    const result = await query(
      `SELECT d.id, d.name, d.code, d.description, d.is_active, d.created_at,
              u.first_name || ' ' || u.last_name AS hod_name,
              (SELECT COUNT(*) FROM students s JOIN users su ON su.id = s.user_id WHERE su.department_id = d.id) AS student_count,
              (SELECT COUNT(*) FROM faculty f JOIN users fu ON fu.id = f.user_id WHERE fu.department_id = d.id) AS faculty_count
       FROM departments d
       LEFT JOIN users u ON u.role = 'hod' AND u.department_id = d.id AND u.is_active = TRUE
       ${where}
       ORDER BY d.name
       LIMIT $${idx} OFFSET $${idx + 1}`,
      dataParams
    );
    return paginated(res, result.rows, getPaginationMeta(total, page, limit), 'Departments retrieved.');
  } catch (err) { next(err); }
};

const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;
    const result = await query(
      `INSERT INTO departments (name, code, description) VALUES ($1, $2, $3) RETURNING *`,
      [name, code, description || null]
    );
    return created(res, result.rows[0], 'Department created.');
  } catch (err) { next(err); }
};

const getDepartmentById = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT d.*, 
              (SELECT COUNT(*) FROM students s JOIN users su ON su.id = s.user_id WHERE su.department_id = d.id) AS student_count,
              (SELECT COUNT(*) FROM faculty f JOIN users fu ON fu.id = f.user_id WHERE fu.department_id = d.id) AS faculty_count,
              (SELECT COUNT(*) FROM programs p WHERE p.department_id = d.id) AS program_count
       FROM departments d WHERE d.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Department not found.' });
    return success(res, result.rows[0], 'Department retrieved.');
  } catch (err) { next(err); }
};

const updateDepartment = async (req, res, next) => {
  try {
    const { name, code, description, is_active } = req.body;
    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) { updates.push(`name = $${idx++}`); params.push(name); }
    if (code !== undefined) { updates.push(`code = $${idx++}`); params.push(code); }
    if (description !== undefined) { updates.push(`description = $${idx++}`); params.push(description); }
    if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); params.push(is_active); }

    if (updates.length === 0) return res.status(400).json({ success: false, message: 'No fields to update.' });
    updates.push(`updated_at = NOW()`);
    params.push(req.params.id);

    const result = await query(
      `UPDATE departments SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Department not found.' });
    return success(res, result.rows[0], 'Department updated.');
  } catch (err) { next(err); }
};

const getDepartmentStudents = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const countResult = await query(
      `SELECT COUNT(*) FROM students s JOIN users u ON u.id = s.user_id WHERE u.department_id = $1`,
      [req.params.id]
    );
    const total = parseInt(countResult.rows[0].count, 10);
    const result = await query(
      `SELECT s.id, s.roll_number, s.enrollment_number, u.first_name, u.last_name, u.email
       FROM students s JOIN users u ON u.id = s.user_id
       WHERE u.department_id = $1
       ORDER BY u.last_name, u.first_name LIMIT $2 OFFSET $3`,
      [req.params.id, limit, (page - 1) * limit]
    );
    return paginated(res, result.rows, getPaginationMeta(total, page, limit), 'Department students retrieved.');
  } catch (err) { next(err); }
};

const getDepartmentFaculty = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT f.id, f.employee_id, f.designation, u.first_name, u.last_name, u.email
       FROM faculty f JOIN users u ON u.id = f.user_id
       WHERE u.department_id = $1
       ORDER BY u.last_name, u.first_name`,
      [req.params.id]
    );
    return success(res, result.rows, 'Department faculty retrieved.');
  } catch (err) { next(err); }
};

const getDepartmentAttendanceStats = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT 
         COUNT(DISTINCT e.student_id) AS total_students,
         COUNT(DISTINCT asess.id) AS total_sessions,
         COUNT(DISTINCT CASE WHEN asess.status = 'submitted' THEN asess.id END) AS submitted_sessions,
         ROUND(AVG(CASE WHEN ar.status = 'present' THEN 100 ELSE 0 END), 2) AS avg_attendance_pct
       FROM departments d
       LEFT JOIN programs p ON p.department_id = d.id
       LEFT JOIN classes c ON c.program_id = p.id
       LEFT JOIN enrollments e ON e.class_id = c.id AND e.status = 'active'
       LEFT JOIN class_subjects cs ON cs.class_id = c.id
       LEFT JOIN attendance_sessions asess ON asess.class_subject_id = cs.id
       LEFT JOIN attendance_records ar ON ar.session_id = asess.id AND ar.student_id = e.student_id
       WHERE d.id = $1`,
      [req.params.id]
    );
    return success(res, result.rows[0], 'Department attendance stats retrieved.');
  } catch (err) { next(err); }
};

module.exports = {
  listDepartments, createDepartment, getDepartmentById, updateDepartment,
  getDepartmentStudents, getDepartmentFaculty, getDepartmentAttendanceStats,
};
