import Trip from '../models/Trip.js';
import User from '../models/User.js';
import CompanySetting from '../models/CompanySetting.js';
import { AppError } from '../utils/apiResponse.js';

/**
 * Build a MongoDB query filter restricting trip visibility by the authenticated user's role.
 * Never trusts user IDs supplied by the frontend; always reads req.user.
 */
export const buildTripScopeFilter = (user) => {
  if (!user) return { _id: null };
  if (user.role === 'Admin') return {};
  if (user.role === 'Operations') return { createdBy: user._id };
  if (user.role === 'Accounts') return { assignedAccountsUser: user._id };
  return { _id: null };
};

/**
 * Verify that the authenticated user is permitted to access/modify the given trip.
 */
export const assertCanAccessTrip = (trip, user) => {
  if (!trip) {
    throw new AppError('Trip not found', 404);
  }
  if (!user) {
    throw new AppError('Authentication required.', 401);
  }
  if (user.role === 'Admin') return true;

  if (user.role === 'Operations') {
    const creatorId = trip.createdBy?._id || trip.createdBy;
    if (!creatorId || String(creatorId) !== String(user._id)) {
      throw new AppError(
        'Access denied. Operations users can only view or manage trips they personally created.',
        403
      );
    }
    return true;
  }

  if (user.role === 'Accounts') {
    const assigneeId = trip.assignedAccountsUser?._id || trip.assignedAccountsUser;
    if (!assigneeId || String(assigneeId) !== String(user._id)) {
      throw new AppError(
        'Access denied. Accounts users can only access trips assigned to their account.',
        403
      );
    }
    return true;
  }

  throw new AppError('Access denied.', 403);
};

/**
 * Return matching Trip ObjectIds for the current user, or null if Admin (unrestricted).
 */
export const getVisibleTripIds = async (user, extraTripFilter = {}) => {
  if (!user) return [];
  if (user.role === 'Admin' && Object.keys(extraTripFilter).length === 0) {
    return null;
  }
  const scope = buildTripScopeFilter(user);
  const trips = await Trip.find({ ...scope, ...extraTripFilter }).select('_id').lean();
  return trips.map((t) => t._id);
};

/**
 * Resolve which active Accounts user should be assigned to a newly created trip
 * according to the Admin-configured CompanySetting assignment mechanism.
 */
export const resolveAccountsAssignee = async ({ requestedAccountsUserId = null, actorUser }) => {
  const setting = await CompanySetting.findOne().lean();
  const mode = setting?.accountsAssignmentMode || 'default_user';

  // Explicit Accounts assignee chosen during trip creation by Admin or Operations
  if (requestedAccountsUserId && ['Admin', 'Operations'].includes(actorUser?.role)) {
    const candidate = await User.findOne({
      _id: requestedAccountsUserId,
      role: 'Accounts',
      isActive: true,
    }).lean();
    if (!candidate) {
      throw new AppError('Selected Accounts user must be an active Accounts staff member.', 400);
    }
    return candidate._id;
  }

  if (mode === 'least_loaded') {
    const activeAccounts = await User.find({ role: 'Accounts', isActive: true })
      .sort({ createdAt: 1 })
      .select('_id')
      .lean();
    if (activeAccounts.length === 0) {
      throw new AppError('No active Accounts user is available for trip assignment.', 400);
    }

    const loadCounts = await Trip.aggregate([
      {
        $match: {
          status: { $nin: ['Completed', 'Cancelled'] },
          assignedAccountsUser: { $in: activeAccounts.map((u) => u._id) },
        },
      },
      { $group: { _id: '$assignedAccountsUser', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(loadCounts.map((c) => [String(c._id), c.count]));
    activeAccounts.sort(
      (a, b) => (countMap.get(String(a._id)) || 0) - (countMap.get(String(b._id)) || 0)
    );
    return activeAccounts[0]._id;
  }

  // Default: Admin-configured defaultAccountsUser (fallback to first active Accounts user)
  if (setting?.defaultAccountsUser) {
    const defUser = await User.findOne({
      _id: setting.defaultAccountsUser,
      role: 'Accounts',
      isActive: true,
    }).lean();
    if (defUser) return defUser._id;
  }

  const firstAccounts = await User.findOne({ role: 'Accounts', isActive: true })
    .sort({ createdAt: 1 })
    .select('_id')
    .lean();

  if (!firstAccounts) {
    throw new AppError(
      'No active Accounts user found in the system. Ask Admin to create or activate an Accounts user.',
      400
    );
  }

  return firstAccounts._id;
};
