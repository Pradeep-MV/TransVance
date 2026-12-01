import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { recordAuditLog } from '../services/auditService.js';

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      userId: user.userId,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );

const formatUser = (u) => ({
  id: u._id,
  userId: u.userId,
  name: u.name,
  email: u.email,
  mobile: u.mobile || '',
  role: u.role,
  isActive: u.isActive,
  lastLoginAt: u.lastLoginAt,
  createdAt: u.createdAt,
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account is deactivated. Please contact your Admin.', 403);
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const token = signToken(user);

  await recordAuditLog({
    req,
    user,
    action: 'LOGIN',
    module: 'Auth',
    recordId: user.userId,
    remarks: `User ${user.email} logged in`,
  });

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      token,
      user: formatUser(user),
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  await recordAuditLog({
    req,
    action: 'LOGOUT',
    module: 'Auth',
    recordId: req.user.userId,
    remarks: `User ${req.user.email} logged out`,
  });

  return sendSuccess(res, {
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: 'Profile fetched',
    data: { user: formatUser(req.user) },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, mobile } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404);

  const previousValues = { name: user.name, mobile: user.mobile };
  user.name = name;
  user.mobile = mobile || undefined;
  await user.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_PROFILE',
    module: 'Auth',
    recordId: user.userId,
    previousValues,
    updatedValues: { name: user.name, mobile: user.mobile || '' },
  });

  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: { user: formatUser(user) },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user) throw new AppError('User not found', 404);

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect.', 400);
  }

  if (currentPassword === newPassword) {
    throw new AppError('New password must be different from your current password.', 400);
  }

  user.password = newPassword;
  await user.save();

  const token = signToken(user);

  await recordAuditLog({
    req,
    action: 'CHANGE_PASSWORD',
    module: 'Auth',
    recordId: user.userId,
    remarks: 'User changed own password',
  });

  return sendSuccess(res, {
    message: 'Password changed successfully',
    data: { token, user: formatUser(user) },
  });
});
