'use strict';
const authService = require('../services/auth.service');
const { success, error } = require('../utils/response');

const login = async (req, res, next) => {
  try {
    const { email, username, password } = req.body;
    const identifier = email || username;
    const result = await authService.login({
      identifier,
      password,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return success(res, result, 'Login successful.');
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout({
      userId: req.user.id,
      refreshToken,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return success(res, null, 'Logged out successfully.');
  } catch (err) {
    next(err);
  }
};

const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return error(res, 'Refresh token is required.', 400);
    }
    const result = await authService.refreshAccessToken(refreshToken);
    return success(res, result, 'Token refreshed successfully.');
  } catch (err) {
    next(err);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.forgotPassword(email);
    return success(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const result = await authService.resetPassword(token, password);
    return success(res, null, result.message);
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await authService.getMe(req.user.id);
    return success(res, user, 'Profile retrieved successfully.');
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const result = await authService.changePassword(
      req.user.id,
      oldPassword,
      newPassword,
      req.ip,
      req.headers['user-agent']
    );
    return success(res, null, result.message);
  } catch (err) {
    next(err);
  }
};

module.exports = { login, logout, refreshToken, forgotPassword, resetPassword, getMe, changePassword };
