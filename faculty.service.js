'use strict';
const { query } = require('../config/db');

const listFaculty = async ({ filters = {}, page, limit, requestingUser }) => {
  const { search, department_id, is_active } = filters;
  const params = [];
  const conditions = ['1=1'];
  let idx = 1;

  if (requestingUser.role === 'hod') {
    conditions.push(`u.department_id = $${idx++}`);
    params.push(requestingUser.department_id);
  } else if (department_id) {
    conditions.push(`u.department_id = $${idx++}`); params.push(department_id);
  }

  if (is_active !== undefined && is_active !== '') {
    conditions.push(`f.is_active = $${idx++}`); params.push(is_active === 'true');
  }
  if (search) {
    conditions.push(`(u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR f.employee_id ILIKE $${idx})`);
    params.push(`%${search}%`); idx++;
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const countResult = await query(`SELECT COUNT(*) FROM faculty f JOIN users u ON u.id = f.user_id LEFT JOIN departments d ON d.id = u.department_id ${where}`, params);
  const total = parseInt(countResult.rows[0].count, 10);

  const dataParams = [...params, limit, (page - 1) * limit];
  const result = await query(
    `SELECT f.id, f.user_id, f.employee_id, f.designation, f.qualification, f.is_active,
            u.first_name, u.last_name, u.email, u.phone,
            d.id AS department_id, d.name AS department_name
     FROM faculty f
     JOIN users u ON u.id = f.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     ${where}
     ORDER BY u.last_name, u.first_name
     LIMIT $${idx++} OFFSET $${idx++}`,
    dataParams
  );
  return { data: result.rows, total };
};

const getFacultyById = async (facultyId) => {
  const result = await query(
    `SELECT f.id, f.user_id, f.employee_id, f.designation, f.qualification, f.is_active, f.joining_date,
            u.first_name, u.last_name, u.email, u.phone, u.profile_photo,
            d.id AS department_id, d.name AS department_name
     FROM faculty f
     JOIN users u ON u.id = f.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     WHERE f.id = $1`,
    [facultyId]
  );
  if (result.rows.length === 0) { const err = new Error('Faculty not found.'); err.statusCode = 404; throw err; }
  return result.rows[0];
};

const createFaculty = async (data) => {
  const { user_id, employee_id, designation, qualification, joining_date } = data;
  const result = await query(
    `INSERT INTO faculty (user_id, employee_id, designation, qualification, joining_date)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [user_id, employee_id, designation || null, qualification || null, joining_date || new Date()]
  );
  return result.rows[0];
};

const updateFaculty = async (facultyId, updateData) => {
  const { employee_id, designation, qualification, is_active, joining_date } = updateData;
  const updates = [];
  const params = [];
  let idx = 1;

  if (employee_id !== undefined) { updates.push(`employee_id = $${idx++}`); params.push(employee_id); }
  if (designation !== undefined) { updates.push(`designation = $${idx++}`); params.push(designation); }
  if (qualification !== undefined) { updates.push(`qualification = $${idx++}`); params.push(qualification); }
  if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); params.push(is_active); }
  if (joining_date !== undefined) { updates.push(`joining_date = $${idx++}`); params.push(joining_date); }

  if (updates.length === 0) { const err = new Error('No fields to update.'); err.statusCode = 400; throw err; }

  updates.push(`updated_at = NOW()`);
  params.push(facultyId);

  const result = await query(
    `UPDATE faculty SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
    params
  );
  if (result.rows.length === 0) { const err = new Error('Faculty not found.'); err.statusCode = 404; throw err; }
  return result.rows[0];
};

const getFacultyAssignments = async (facultyId) => {
  const result = await query(
    `SELECT cs.id, cs.class_id, c.name AS class_name, c.section,
            s.id AS subject_id, s.name AS subject_name, s.code AS subject_code, s.credits,
            ay.name AS academic_year
     FROM class_subjects cs
     JOIN classes c ON c.id = cs.class_id
     JOIN subjects s ON s.id = cs.subject_id
     LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
     WHERE cs.faculty_id = $1 AND cs.is_active = TRUE
     ORDER BY s.name`,
    [facultyId]
  );
  return result.rows;
};

const getFacultyTimetable = async (facultyId) => {
  const result = await query(
    `SELECT ts.id, ts.day_of_week, ts.start_time, ts.end_time, ts.room,
            c.name AS class_name, c.section, s.name AS subject_name, s.code AS subject_code
     FROM timetable_slots ts
     JOIN class_subjects cs ON cs.id = ts.class_subject_id
     JOIN classes c ON c.id = cs.class_id
     JOIN subjects s ON s.id = cs.subject_id
     WHERE cs.faculty_id = $1
     ORDER BY ts.day_of_week, ts.start_time`,
    [facultyId]
  );
  return result.rows;
};

const getFacultySessions = async (facultyId, { page, limit }) => {
  const countResult = await query(
    `SELECT COUNT(*) FROM attendance_sessions asess
     JOIN class_subjects cs ON cs.id = asess.class_subject_id
     WHERE cs.faculty_id = $1`, [facultyId]
  );
  const total = parseInt(countResult.rows[0].count, 10);

  const result = await query(
    `SELECT asess.id, asess.date, asess.start_time, asess.end_time, asess.status,
            s.name AS subject_name, s.code AS subject_code,
            c.name AS class_name, c.section,
            (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = asess.id) AS total_records,
            (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = asess.id AND ar.status = 'present') AS present_count
     FROM attendance_sessions asess
     JOIN class_subjects cs ON cs.id = asess.class_subject_id
     JOIN subjects s ON s.id = cs.subject_id
     JOIN classes c ON c.id = cs.class_id
     WHERE cs.faculty_id = $1
     ORDER BY asess.date DESC
     LIMIT $2 OFFSET $3`,
    [facultyId, limit, (page - 1) * limit]
  );
  return { data: result.rows, total };
};

module.exports = { listFaculty, getFacultyById, createFaculty, updateFaculty, getFacultyAssignments, getFacultyTimetable, getFacultySessions };
