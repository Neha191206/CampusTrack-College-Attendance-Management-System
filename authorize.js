'use strict';
const { error } = require('../utils/response');

/**
 * Factory function to create role-based authorization middleware
 * @param {...string} roles - Allowed roles
 * @returns {Function} Express middleware
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, 'Authentication required.', 401);
    }

    if (!roles.includes(req.user.role)) {
      return error(
        res,
        `Access denied. Required role(s): ${roles.join(', ')}. Your role: ${req.user.role}`,
        403
      );
    }

    next();
  };
};

/**
 * Middleware that allows the user to access their own resource OR admins
 * @param {Function} getResourceUserId - Function to extract the owner's user_id from req
 */
const authorizeOwnerOrAdmin = (getResourceUserId) => {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, 'Authentication required.', 401);
    }

    if (['admin', 'principal'].includes(req.user.role)) {
      return next();
    }

    const resourceUserId = getResourceUserId(req);
    if (req.user.id === resourceUserId) {
      return next();
    }

    return error(res, 'Access denied. You can only access your own resources.', 403);
  };
};

module.exports = authorize;
module.exports.authorizeOwnerOrAdmin = authorizeOwnerOrAdmin;
