'use strict';
const { Router } = require('express');
const controller = require('../controllers/faculty.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = Router();
router.use(authenticate);

router.get('/', authorize('admin', 'hod', 'principal'), controller.listFaculty);
router.post('/', authorize('admin'), controller.createFaculty);
router.get('/:id', authorize('admin', 'hod', 'faculty', 'principal'), controller.getFacultyById);
router.patch('/:id', authorize('admin', 'hod'), controller.updateFaculty);
router.get('/:id/assignments', authorize('admin', 'hod', 'faculty', 'principal'), controller.getFacultyAssignments);
router.get('/:id/timetable', authorize('admin', 'hod', 'faculty', 'principal'), controller.getFacultyTimetable);
router.get('/:id/attendance-sessions', authorize('admin', 'hod', 'faculty', 'principal'), controller.getFacultySessions);

module.exports = router;
