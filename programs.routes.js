'use strict';
const { Router } = require('express');
const controller = require('../controllers/programs.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = Router();
router.use(authenticate);

router.get('/', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.listPrograms);
router.post('/', authorize('admin'), controller.createProgram);
router.get('/:id', authorize('admin', 'hod', 'faculty', 'student', 'principal'), controller.getProgramById);
router.patch('/:id', authorize('admin'), controller.updateProgram);

module.exports = router;
