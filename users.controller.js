'use strict';
const usersService = require('../services/users.service');
const { success, error, paginated, created } = require('../utils/response');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listUsers = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const filters = {
      role: req.query.role,
      is_active: req.query.is_active,
      search: req.query.search,
      department_id: req.query.department_id,
    };
    const { data, total } = await usersService.listUsers({ filters, page, limit, requestingUser: req.user });
    return paginated(res, data, getPaginationMeta(total, page, limit), 'Users retrieved successfully.');
  } catch (err) { next(err); }
};

const createUser = async (req, res, next) => {
  try {
    const user = await usersService.createUser(req.body, req.user);
    return created(res, user, 'User created successfully.');
  } catch (err) { next(err); }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await usersService.getUserById(req.params.id, req.user);
    return success(res, user, 'User retrieved successfully.');
  } catch (err) { next(err); }
};

const updateUser = async (req, res, next) => {
  try {
    const user = await usersService.updateUser(req.params.id, req.body, req.user);
    return success(res, user, 'User updated successfully.');
  } catch (err) { next(err); }
};

const toggleUserActive = async (req, res, next) => {
  try {
    const user = await usersService.toggleUserActive(req.params.id, req.user);
    return success(res, user, `User ${user.is_active ? 'activated' : 'deactivated'} successfully.`);
  } catch (err) { next(err); }
};

const adminResetPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return error(res, 'New password must be at least 8 characters.', 400);
    }
    const user = await usersService.adminResetPassword(req.params.id, newPassword, req.user);
    return success(res, { id: user.id }, 'Password reset successfully.');
  } catch (err) { next(err); }
};

const deleteUser = async (req, res, next) => {
  try {
    await usersService.deleteUser(req.params.id, req.user);
    return success(res, null, 'User deleted successfully.');
  } catch (err) { next(err); }
};

module.exports = { listUsers, createUser, getUserById, updateUser, toggleUserActive, adminResetPassword, deleteUser };
