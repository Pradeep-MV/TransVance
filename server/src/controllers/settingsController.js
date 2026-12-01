import CompanySetting from '../models/CompanySetting.js';
import AuditLog from '../models/AuditLog.js';
import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { recordAuditLog } from '../services/auditService.js';

export const getSettings = asyncHandler(async (_req, res) => {
  let settings = await CompanySetting.findOne().lean();
  if (!settings) {
    settings = await CompanySetting.create({});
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

  const previousValues = settings.toObject();
  Object.assign(settings, req.body, { updatedBy: req.user._id });
  await settings.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_SETTINGS',
    module: 'Settings',
    recordId: String(settings._id),
    previousValues: {
      companyName: previousValues.companyName,
      expiryAlertDays: previousValues.expiryAlertDays,
      requireFareApprovalForPayment: previousValues.requireFareApprovalForPayment,
    },
    updatedValues: req.body,
  });

  return sendSuccess(res, {
    message: 'Settings saved successfully',
    data: settings,
  });
});

export const getRecentAuditLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(50, parseInt(req.query.limit, 10) || 15);
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();
  return sendSuccess(res, {
    message: 'Audit logs retrieved',
    data: logs,
  });
});
