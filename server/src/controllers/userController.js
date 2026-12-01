import User from '../models/User.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { recordAuditLog } from '../services/auditService.js';

const generateNextUserId = async () => {
  const lastUser = await User.findOne().sort({ createdAt: -1 }).select('userId').lean();
  if (!lastUser?.userId) return 'USR-0001';
  const match = lastUser.userId.match(/USR-(\d+)/);
  const nextNum = match ? parseInt(match[1], 10) + 1 : 1;
  return `USR-${String(nextNum).padStart(4, '0')}`;
};

export const listUsers = asyncHandler(async (req, res) => {
  const { search = '', role = '', status = '', page = 1, limit = 10 } = req.query;
  const query = {};

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { email: regex }, { userId: regex }, { mobile: regex }];
  }
  if (role) query.role = role;
  if (status === 'active') query.isActive = true;
  if (status === 'inactive') query.isActive = false;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

  const [users, total] = await Promise.all([
    User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    User.countDocuments(query),
  ]);

  return sendSuccess(res, {
    message: 'Users retrieved',
    data: users,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, mobile, password, role, isActive = true } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('A user with this email already exists.', 409);
  }

  const userId = await generateNextUserId();
  const created = await User.create({
    userId,
    name,
    email: email.toLowerCase(),
    mobile: mobile || undefined,
    password,
    role,
    isActive,
    createdBy: req.user._id,
  });

  await recordAuditLog({
    req,
    action: 'CREATE_USER',
    module: 'UserManagement',
    recordId: created.userId,
    updatedValues: { name: created.name, email: created.email, role: created.role, isActive: created.isActive },
  });

  const safeUser = created.toObject();
  delete safeUser.password;

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Staff account created successfully',
    data: safeUser,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, email, mobile, role, password } = req.body;

  const user = await User.findById(id);
  if (!user) throw new AppError('User not found.', 404);

  if (email.toLowerCase() !== user.email) {
    const dup = await User.findOne({ email: email.toLowerCase(), _id: { $ne: id } });
    if (dup) throw new AppError('Another user already uses this email address.', 409);
  }

  // Prevent removing the last active Admin
  if (user.role === 'Admin' && role !== 'Admin') {
    const otherAdmins = await User.countDocuments({ _id: { $ne: id }, role: 'Admin', isActive: true });
    if (otherAdmins === 0) {
      throw new AppError('Cannot demote the only active Admin account.', 400);
    }
  }

  const previousValues = {
    name: user.name,
    email: user.email,
    mobile: user.mobile || '',
    role: user.role,
  };

  user.name = name;
  user.email = email.toLowerCase();
  user.mobile = mobile || undefined;
  user.role = role;
  if (password) {
    user.password = password;
  }

  await user.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_USER',
    module: 'UserManagement',
    recordId: user.userId,
    previousValues,
    updatedValues: {
      name: user.name,
      email: user.email,
      mobile: user.mobile || '',
      role: user.role,
      passwordReset: Boolean(password),
    },
  });

  const safeUser = user.toObject();
  delete safeUser.password;

  return sendSuccess(res, {
    message: 'User updated successfully',
    data: safeUser,
  });
});

export const toggleUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (String(req.user._id) === String(id) && !isActive) {
    throw new AppError('You cannot deactivate your own active session account.', 400);
  }

  const user = await User.findById(id);
  if (!user) throw new AppError('User not found.', 404);

  if (!isActive && user.role === 'Admin') {
    const activeAdmins = await User.countDocuments({ _id: { $ne: id }, role: 'Admin', isActive: true });
    if (activeAdmins === 0) {
      throw new AppError('At least one active Admin account must remain active.', 400);
    }
  }

  const prevStatus = user.isActive;
  user.isActive = isActive;
  await user.save({ validateBeforeSave: false });

  await recordAuditLog({
    req,
    action: isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    module: 'UserManagement',
    recordId: user.userId,
    previousValues: { isActive: prevStatus },
    updatedValues: { isActive },
  });

  const safeUser = user.toObject();
  delete safeUser.password;

  return sendSuccess(res, {
    message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
    data: safeUser,
  });
});
