import CompanySetting from '../models/CompanySetting.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { recordAuditLog } from '../services/auditService.js';

export const getSettings = asyncHandler(async (_req, res) => {
  let settings = await CompanySetting.findOne()
    .populate('defaultAccountsUser', 'userId name email role isActive')
    .lean();
  if (!settings) {
    const created = await CompanySetting.create({});
    settings = await CompanySetting.findById(created._id)
      .populate('defaultAccountsUser', 'userId name email role isActive')
      .lean();
  }
  return sendSuccess(res, {
    message: 'Company settings retrieved',
    data: settings,
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  let settings = await CompanySetting.findOne();
  if (!settings) {
    settings = new CompanySetting();
  }

  const updateData = { ...req.body };
  if (updateData.defaultAccountsUser) {
    const accUser = await User.findOne({
      _id: updateData.defaultAccountsUser,
      role: 'Accounts',
      isActive: true,
    }).lean();
    if (!accUser) {
      throw new AppError('Default Accounts assignee must be an active Accounts user.', 400);
    }
  } else {
    updateData.defaultAccountsUser = null;
  }

  const previousValues = settings.toObject();
  Object.assign(settings, updateData, { updatedBy: req.user._id });
  await settings.save();

  const populated = await CompanySetting.findById(settings._id)
    .populate('defaultAccountsUser', 'userId name email role isActive')
    .lean();

  await recordAuditLog({
    req,
    action: 'UPDATE_SETTINGS',
    module: 'Settings',
    recordId: String(settings._id),
    previousValues: {
      companyName: previousValues.companyName,
      expiryAlertDays: previousValues.expiryAlertDays,
      requireFareApprovalForPayment: previousValues.requireFareApprovalForPayment,
      accountsAssignmentMode: previousValues.accountsAssignmentMode,
      defaultAccountsUser: previousValues.defaultAccountsUser ? String(previousValues.defaultAccountsUser) : null,
    },
    updatedValues: updateData,
  });

  return sendSuccess(res, {
    message: 'Settings saved successfully',
    data: populated,
  });
});

export const getRecentAuditLogs = asyncHandler(async (req, res) => {
  const { module = '', search = '', limit = 25 } = req.query;
  const query = {};
  if (module) query.module = module;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ action: regex }, { recordId: regex }, { userName: regex }, { remarks: regex }];
  }
  const limitNum = Math.min(100, parseInt(limit, 10) || 25);
  const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(limitNum).lean();
  return sendSuccess(res, {
    message: 'Audit logs retrieved',
    data: logs,
  });
});
