import AuditLog from '../models/AuditLog.js';

export const recordAuditLog = async ({
  req = null,
  user = null,
  action,
  module,
  recordId,
  previousValues = null,
  updatedValues = null,
  remarks = '',
  session = null,
}) => {
  const actor = user || req?.user || null;
  const payload = {
    user: actor?._id || null,
    userName: actor?.name || 'System',
    userRole: actor?.role || 'System',
    action,
    module,
    recordId: String(recordId),
    previousValues,
    updatedValues,
    remarks,
    ipAddress: req?.ip || '',
  };

  if (session) {
    await AuditLog.create([payload], { session });
  } else {
    await AuditLog.create(payload);
  }
};
