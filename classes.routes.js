'use strict';
const { Router } = require('express');
const controller = require('../controllers/classes.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = Router();
router.use(authenticate);

router.get('/', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.listClasses);
router.post('/', authorize('admin'), controller.createClass);
router.get('/:id', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getClassById);
router.patch('/:id', authorize('admin', 'hod'), controller.updateClass);
router.get('/:id/students', authorize('admin', 'hod', 'faculty', 'principal'), controller.getClassStudents);
router.get('/:id/subjects', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getClassSubjects);
router.get('/:id/timetable', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getClassTimetable);
router.get('/:id/attendance-summary', authorize('admin', 'hod', 'faculty', 'principal'), controller.getClassAttendanceSummary);

module.exports = router;
