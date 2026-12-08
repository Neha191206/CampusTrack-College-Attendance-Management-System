'use strict';
const { Router } = require('express');
const controller = require('../controllers/departments.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = Router();
router.use(authenticate);

router.get('/', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.listDepartments);
router.post('/', authorize('admin'), controller.createDepartment);
router.get('/:id', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getDepartmentById);
router.patch('/:id', authorize('admin'), controller.updateDepartment);
router.get('/:id/students', authorize('admin', 'hod', 'principal'), controller.getDepartmentStudents);
router.get('/:id/faculty', authorize('admin', 'hod', 'principal'), controller.getDepartmentFaculty);
router.get('/:id/attendance-stats', authorize('admin', 'hod', 'principal'), controller.getDepartmentAttendanceStats);

module.exports = router;
