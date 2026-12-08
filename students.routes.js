'use strict';
const { Router } = require('express');
const controller = require('../controllers/students.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = Router();
router.use(authenticate);

router.get('/', authorize('admin', 'hod', 'faculty', 'principal', 'student'), controller.listStudents);
router.post('/', authorize('admin'), controller.createStudent);
router.get('/:id', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getStudentById);
router.patch('/:id', authorize('admin', 'hod'), controller.updateStudent);
router.get('/:id/attendance', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getStudentAttendance);
router.get('/:id/attendance/:subjectId', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getStudentSubjectAttendance);
router.get('/:id/attendance-calendar', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getStudentAttendanceCalendar);
router.get('/:id/leave-requests', authorize('admin', 'hod', 'student', 'principal'), controller.getStudentLeaveRequests);
router.get('/:id/correction-requests', authorize('admin', 'hod', 'student', 'principal'), controller.getStudentCorrectionRequests);

module.exports = router;
