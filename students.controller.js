'use strict';
const studentsService = require('../services/students.service');
const { success, paginated, created } = require('../utils/response');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listStudents = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const { data, total } = await studentsService.listStudents({ filters: req.query, page, limit, requestingUser: req.user });
    return paginated(res, data, getPaginationMeta(total, page, limit), 'Students retrieved.');
  } catch (err) { next(err); }
};

const createStudent = async (req, res, next) => {
  try {
    const student = await studentsService.createStudent(req.body, req.user);
    return created(res, student, 'Student created successfully.');
  } catch (err) { next(err); }
};

const getStudentById = async (req, res, next) => {
  try {
    const student = await studentsService.getStudentById(req.params.id, req.user);
    return success(res, student, 'Student retrieved.');
  } catch (err) { next(err); }
};

const updateStudent = async (req, res, next) => {
  try {
    const student = await studentsService.updateStudent(req.params.id, req.body, req.user);
    return success(res, student, 'Student updated.');
  } catch (err) { next(err); }
};

const getStudentAttendance = async (req, res, next) => {
  try {
    const data = await studentsService.getStudentAttendanceSummary(req.params.id, req.user);
    return success(res, data, 'Attendance summary retrieved.');
  } catch (err) { next(err); }
};

const getStudentSubjectAttendance = async (req, res, next) => {
  try {
    const data = await studentsService.getStudentSubjectAttendance(req.params.id, req.params.subjectId, req.user);
    return success(res, data, 'Subject attendance retrieved.');
  } catch (err) { next(err); }
};

const getStudentAttendanceCalendar = async (req, res, next) => {
  try {
    const data = await studentsService.getStudentAttendanceCalendar(
      req.params.id, req.user, req.query.month, req.query.year
    );
    return success(res, data, 'Calendar data retrieved.');
  } catch (err) { next(err); }
};

const getStudentLeaveRequests = async (req, res, next) => {
  try {
    const { query } = require('../config/db');
    const result = await query(
      `SELECT lr.*, u.first_name || ' ' || u.last_name AS approver_name
       FROM leave_requests lr
       LEFT JOIN users u ON u.id = lr.reviewed_by
       WHERE lr.student_id = $1 ORDER BY lr.created_at DESC`,
      [req.params.id]
    );
    return success(res, result.rows, 'Leave requests retrieved.');
  } catch (err) { next(err); }
};

const getStudentCorrectionRequests = async (req, res, next) => {
  try {
    const { query } = require('../config/db');
    const result = await query(
      `SELECT cr.*, u.first_name || ' ' || u.last_name AS approver_name
       FROM correction_requests cr
       LEFT JOIN users u ON u.id = cr.reviewed_by
       WHERE cr.student_id = $1 ORDER BY cr.created_at DESC`,
      [req.params.id]
    );
    return success(res, result.rows, 'Correction requests retrieved.');
  } catch (err) { next(err); }
};

module.exports = {
  listStudents, createStudent, getStudentById, updateStudent,
  getStudentAttendance, getStudentSubjectAttendance, getStudentAttendanceCalendar,
  getStudentLeaveRequests, getStudentCorrectionRequests,
};
