'use strict';
const { query } = require('../config/db');
const { success, paginated, created } = require('../utils/response');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listClasses = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const { program_id, semester, academic_year_id, search } = req.query;
    const params = [];
    const conditions = [];
    let idx = 1;

    if (program_id) { conditions.push(`c.program_id = $${idx++}`); params.push(program_id); }
    if (semester) { conditions.push(`c.semester = $${idx++}`); params.push(semester); }
    if (academic_year_id) { conditions.push(`c.academic_year_id = $${idx++}`); params.push(academic_year_id); }
    if (search) { conditions.push(`(c.name ILIKE $${idx} OR c.section ILIKE $${idx})`); params.push(`%${search}%`); idx++; }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await query(`SELECT COUNT(*) FROM classes c ${where}`, params);
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await query(
      `SELECT c.id, c.name, c.section, c.semester, c.is_active,
              p.name AS program_name, p.code AS program_code,
              ay.name AS academic_year,
              (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id AND e.status = 'active') AS student_count
       FROM classes c
       LEFT JOIN programs p ON p.id = c.program_id
       LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
       ${where}
       ORDER BY c.name, c.section
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, limit, (page - 1) * limit]
    );
    return paginated(res, result.rows, getPaginationMeta(total, page, limit), 'Classes retrieved.');
  } catch (err) { next(err); }
};

const createClass = async (req, res, next) => {
  try {
    const { name, section, program_id, semester, academic_year_id } = req.body;
    const result = await query(
      `INSERT INTO classes (name, section, program_id, semester, academic_year_id) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, section || null, program_id, semester, academic_year_id]
    );
    return created(res, result.rows[0], 'Class created.');
  } catch (err) { next(err); }
};

const getClassById = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT c.*, p.name AS program_name, ay.name AS academic_year
       FROM classes c LEFT JOIN programs p ON p.id = c.program_id LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Class not found.' });
    return success(res, result.rows[0], 'Class retrieved.');
  } catch (err) { next(err); }
};

const updateClass = async (req, res, next) => {
  try {
    const { name, section, semester, is_active } = req.body;
    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) { updates.push(`name = $${idx++}`); params.push(name); }
    if (section !== undefined) { updates.push(`section = $${idx++}`); params.push(section); }
    if (semester !== undefined) { updates.push(`semester = $${idx++}`); params.push(semester); }
    if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); params.push(is_active); }

    if (updates.length === 0) return res.status(400).json({ success: false, message: 'No fields to update.' });
    updates.push(`updated_at = NOW()`);
    params.push(req.params.id);

    const result = await query(`UPDATE classes SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`, params);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Class not found.' });
    return success(res, result.rows[0], 'Class updated.');
  } catch (err) { next(err); }
};

const getClassStudents = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT s.id, s.roll_number, s.enrollment_number, u.first_name, u.last_name, u.email, e.status AS enrollment_status
       FROM enrollments e
       JOIN students s ON s.id = e.student_id
       JOIN users u ON u.id = s.user_id
       WHERE e.class_id = $1 AND e.status = 'active'
       ORDER BY s.roll_number`,
      [req.params.id]
    );
    return success(res, result.rows, 'Class students retrieved.');
  } catch (err) { next(err); }
};

const getClassSubjects = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT cs.id, cs.is_active, s.id AS subject_id, s.name, s.code, s.credits,
              f.id AS faculty_id, u.first_name || ' ' || u.last_name AS faculty_name
       FROM class_subjects cs
       JOIN subjects s ON s.id = cs.subject_id
       LEFT JOIN faculty f ON f.id = cs.faculty_id
       LEFT JOIN users u ON u.id = f.user_id
       WHERE cs.class_id = $1
       ORDER BY s.name`,
      [req.params.id]
    );
    return success(res, result.rows, 'Class subjects retrieved.');
  } catch (err) { next(err); }
};

const getClassTimetable = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT ts.id, ts.day_of_week, ts.start_time, ts.end_time, ts.room,
              s.name AS subject_name, s.code AS subject_code,
              f.id AS faculty_id, u.first_name || ' ' || u.last_name AS faculty_name
       FROM timetable_slots ts
       JOIN class_subjects cs ON cs.id = ts.class_subject_id
       JOIN subjects s ON s.id = cs.subject_id
       LEFT JOIN faculty f ON f.id = cs.faculty_id
       LEFT JOIN users u ON u.id = f.user_id
       WHERE cs.class_id = $1
       ORDER BY ts.day_of_week, ts.start_time`,
      [req.params.id]
    );
    return success(res, result.rows, 'Class timetable retrieved.');
  } catch (err) { next(err); }
};

const getClassAttendanceSummary = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT s.id AS student_id, u.first_name || ' ' || u.last_name AS student_name, s.roll_number,
              COUNT(ar.id) AS total_sessions,
              SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) AS present_count,
              ROUND(100.0 * SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) / NULLIF(COUNT(ar.id), 0), 2) AS attendance_pct
       FROM enrollments e
       JOIN students s ON s.id = e.student_id
       JOIN users u ON u.id = s.user_id
       LEFT JOIN attendance_records ar ON ar.student_id = s.id
       LEFT JOIN attendance_sessions asess ON asess.id = ar.session_id
       LEFT JOIN class_subjects cs ON cs.id = asess.class_subject_id AND cs.class_id = e.class_id
       WHERE e.class_id = $1 AND e.status = 'active'
       GROUP BY s.id, u.first_name, u.last_name, s.roll_number
       ORDER BY attendance_pct ASC`,
      [req.params.id]
    );
    return success(res, result.rows, 'Class attendance summary retrieved.');
  } catch (err) { next(err); }
};

module.exports = {
  listClasses, createClass, getClassById, updateClass,
  getClassStudents, getClassSubjects, getClassTimetable, getClassAttendanceSummary,
};
