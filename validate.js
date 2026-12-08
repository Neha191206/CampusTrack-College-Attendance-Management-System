'use strict';
const { validationResult } = require('express-validator');
const { error } = require('../utils/response');

/**
 * Middleware to handle express-validator errors
 * Must be placed after validation chain middleware
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value,
    }));
    return error(res, 'Validation failed. Please check your input.', 422, formatted);
  }
  next();
};

module.exports = validate;
