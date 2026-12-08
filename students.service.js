'use strict';
const { query } = require('../config/db');
const { getPaginationMeta } = require('../utils/pagination');
const { calculateAttendancePercentage, getThresholdStatus } = require('../utils/attendanceCalc');

const listStudents = async ({ filters = {}, page, limit, requestingUser }) => {
  const { search, department_id, class_id, is_active } = filters;
  const params = [];
  const conditions = ['1=1'];
  let idx = 1;

  // Role-based filtering
  if (requestingUser.role === 'hod') {
    conditions.push(`d.id = $${idx++}`);
    params.push(requestingUser.department_id);
  } else if (requestingUser.role === 'student') {
    conditions.push(`s.user_id = $${idx++}`);
    params.push(requestingUser.id);
  } else if (department_id) {
    conditions.push(`d.id = $${idx++}`);
    params.push(department_id);
  }

  if (class_id) { conditions.push(`e.class_id = $${idx++}`); params.push(class_id); }
  if (is_active !== undefined && is_active !== '') {
    conditions.push(`s.is_active = $${idx++}`); params.push(is_active === 'true');
  }
  if (search) {
    conditions.push(`(u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR s.roll_number ILIKE $${idx} OR s.enrollment_number ILIKE $${idx})`);
    params.push(`%${search}%`); idx++;
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await query(
    `SELECT COUNT(DISTINCT s.id) FROM students s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN enrollments e ON e.student_id = s.id
     ${where}`, params
  );
  const total = parseInt(countResult.rows[0].count, 10);

  const dataParams = [...params, limit, (page - 1) * limit];
  const result = await query(
    `SELECT DISTINCT s.id, s.user_id, s.roll_number, s.enrollment_number, s.admission_date, s.is_active,
            u.first_name, u.last_name, u.email, u.phone,
            d.id AS department_id, d.name AS department_name
     FROM students s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN enrollments e ON e.student_id = s.id
     ${where}
     ORDER BY u.last_name, u.first_name
     LIMIT $${idx++} OFFSET $${idx++}`,
    dataParams
  );

  return { data: result.rows, total };
};

const getStudentById = async (studentId, requestingUser) => {
  // Students can only see themselves
  if (requestingUser.role === 'student' && requestingUser.student_id !== studentId) {
    const err = new Error('Access denied.'); err.statusCode = 403; throw err;
  }

  const result = await query(
    `SELECT s.id, s.user_id, s.roll_number, s.enrollment_number, s.admission_date, s.is_active,
            u.first_name, u.last_name, u.email, u.phone, u.profile_photo,
            d.id AS department_id, d.name AS department_name,
            p.id AS program_id, p.name AS program_name
     FROM students s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN enrollments e ON e.student_id = s.id AND e.status = 'active'
     LEFT JOIN classes c ON c.id = e.class_id
     LEFT JOIN programs p ON p.id = c.program_id
     WHERE s.id = $1`,
    [studentId]
  );

  if (result.rows.length === 0) {
    const err = new Error('Student not found.'); err.statusCode = 404; throw err;
  }

  return result.rows[0];
};

const createStudent = async (studentData, requestingUser) => {
  const { user_id, roll_number, enrollment_number, admission_date } = studentData;
  const result = await query(
    `INSERT INTO students (user_id, roll_number, enrollment_number, admission_date)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [user_id, roll_number, enrollment_number, admission_date || new Date()]
  );
  return result.rows[0];
};

const updateStudent = async (studentId, updateData, requestingUser) => {
  const { roll_number, enrollment_number, is_active, admission_date } = updateData;
  const updates = [];
  const params = [];
  let idx = 1;

  if (roll_number !== undefined) { updates.push(`roll_number = $${idx++}`); params.push(roll_number); }
  if (enrollment_number !== undefined) { updates.push(`enrollment_number = $${idx++}`); params.push(enrollment_number); }
  if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); params.push(is_active); }
  if (admission_date !== undefined) { updates.push(`admission_date = $${idx++}`); params.push(admission_date); }

  if (updates.length === 0) { const err = new Error('No fields to update.'); err.statusCode = 400; throw err; }

  updates.push(`updated_at = NOW()`);
  params.push(studentId);

  const result = await query(
    `UPDATE students SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
    params
  );
  if (result.rows.length === 0) { const err = new Error('Student not found.'); err.statusCode = 404; throw err; }
  return result.rows[0];
};

const getStudentAttendanceSummary = async (studentId, requestingUser) => {
  if (requestingUser.role === 'student' && requestingUser.student_id !== studentId) {
    const err = new Error('Access denied.'); err.statusCode = 403; throw err;
  }

  const result = await query(
    `SELECT cs.id AS class_subject_id, subj.name AS subject_name, subj.code AS subject_code,
            COUNT(ar.id) AS total_sessions,
            SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) AS present_count,
            SUM(CASE WHEN ar.status = 'late' THEN 1 ELSE 0 END) AS late_count,
            SUM(CASE WHEN ar.status = 'excused' THEN 1 ELSE 0 END) AS excused_count,
            SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END) AS absent_count
     FROM attendance_records ar
     JOIN attendance_sessions asess ON asess.id = ar.session_id
     JOIN class_subjects cs ON cs.id = asess.class_subject_id
     JOIN subjects subj ON subj.id = cs.subject_id
     WHERE ar.student_id = $1 AND asess.status = 'submitted'
     GROUP BY cs.id, subj.name, subj.code
     ORDER BY subj.name`,
    [studentId]
  );

  const { getPolicySettings } = require('./settings.service');
  let policy;
  try {
    policy = await getPolicySettings();
  } catch {
    policy = { countLateAsPresent: true, excludeExcused: true, threshold: 75 };
  }

  const subjects = result.rows.map(row => {
    const percentage = calculateAttendancePercentage(
      parseInt(row.present_count),
      parseInt(row.late_count),
      parseInt(row.excused_count),
      parseInt(row.total_sessions),
      policy
    );
    return {
      ...row,
      attendance_percentage: percentage,
      status: getThresholdStatus(percentage, policy.threshold),
    };
  });

  return subjects;
};

const getStudentSubjectAttendance = async (studentId, subjectId, requestingUser) => {
  if (requestingUser.role === 'student' && requestingUser.student_id !== studentId) {
    const err = new Error('Access denied.'); err.statusCode = 403; throw err;
  }

  const result = await query(
    `SELECT ar.id, ar.status, ar.remarks, asess.date, asess.start_time, asess.end_time,
            subj.name AS subject_name, subj.code AS subject_code
     FROM attendance_records ar
     JOIN attendance_sessions asess ON asess.id = ar.session_id
     JOIN class_subjects cs ON cs.id = asess.class_subject_id
     JOIN subjects subj ON subj.id = cs.subject_id
     WHERE ar.student_id = $1 AND cs.id = $2 AND asess.status = 'submitted'
     ORDER BY asess.date DESC`,
    [studentId, subjectId]
  );

  return result.rows;
};

const getStudentAttendanceCalendar = async (studentId, requestingUser, month, year) => {
  if (requestingUser.role === 'student' && requestingUser.student_id !== studentId) {
    const err = new Error('Access denied.'); err.statusCode = 403; throw err;
  }

  const m = parseInt(month) || new Date().getMonth() + 1;
  const y = parseInt(year) || new Date().getFullYear();

  const result = await query(
    `SELECT asess.date, ar.status, subj.name AS subject_name, subj.code AS subject_code
     FROM attendance_records ar
     JOIN attendance_sessions asess ON asess.id = ar.session_id
     JOIN class_subjects cs ON cs.id = asess.class_subject_id
     JOIN subjects subj ON subj.id = cs.subject_id
     WHERE ar.student_id = $1
       AND EXTRACT(MONTH FROM asess.date) = $2
       AND EXTRACT(YEAR FROM asess.date) = $3
       AND asess.status = 'submitted'
     ORDER BY asess.date`,
    [studentId, m, y]
  );

  // Group by date
  const calendar = {};
  for (const row of result.rows) {
    const dateKey = row.date.toISOString().split('T')[0];
    if (!calendar[dateKey]) calendar[dateKey] = [];
    calendar[dateKey].push({ status: row.status, subject: row.subject_name, code: row.subject_code });
  }

  return { month: m, year: y, calendar };
};

module.exports = {
  listStudents,
  getStudentById,
  createStudent,
  updateStudent,
  getStudentAttendanceSummary,
  getStudentSubjectAttendance,
  getStudentAttendanceCalendar,
};
