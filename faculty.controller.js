'use strict';
const facultyService = require('../services/faculty.service');
const { success, paginated, created } = require('../utils/response');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listFaculty = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const { data, total } = await facultyService.listFaculty({ filters: req.query, page, limit, requestingUser: req.user });
    return paginated(res, data, getPaginationMeta(total, page, limit), 'Faculty retrieved.');
  } catch (err) { next(err); }
};

const createFaculty = async (req, res, next) => {
  try {
    const faculty = await facultyService.createFaculty(req.body);
    return created(res, faculty, 'Faculty created.');
  } catch (err) { next(err); }
};

const getFacultyById = async (req, res, next) => {
  try {
    const faculty = await facultyService.getFacultyById(req.params.id);
    return success(res, faculty, 'Faculty retrieved.');
  } catch (err) { next(err); }
};

const updateFaculty = async (req, res, next) => {
  try {
    const faculty = await facultyService.updateFaculty(req.params.id, req.body);
    return success(res, faculty, 'Faculty updated.');
  } catch (err) { next(err); }
};

const getFacultyAssignments = async (req, res, next) => {
  try {
    const data = await facultyService.getFacultyAssignments(req.params.id);
    return success(res, data, 'Assignments retrieved.');
  } catch (err) { next(err); }
};

const getFacultyTimetable = async (req, res, next) => {
  try {
    const data = await facultyService.getFacultyTimetable(req.params.id);
    return success(res, data, 'Timetable retrieved.');
  } catch (err) { next(err); }
};

const getFacultySessions = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const { data, total } = await facultyService.getFacultySessions(req.params.id, { page, limit });
    return paginated(res, data, getPaginationMeta(total, page, limit), 'Sessions retrieved.');
  } catch (err) { next(err); }
};

module.exports = { listFaculty, createFaculty, getFacultyById, updateFaculty, getFacultyAssignments, getFacultyTimetable, getFacultySessions };
