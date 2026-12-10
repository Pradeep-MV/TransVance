import Notification from '../models/Notification.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { computeLiveAlerts } from '../services/notificationService.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const role = req.user.role;
  const userId = req.user._id;

  const [storedNotifications, liveAlerts] = await Promise.all([
    Notification.find({
      isResolved: false,
      targetRoles: role,
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean(),
    computeLiveAlerts(role, req.user),
  ]);

  const formattedStored = storedNotifications.map((n) => ({
    ...n,
    isRead: (n.readBy || []).some((id) => String(id) === String(userId)),
    isLive: false,
  }));

  const liveFormatted = liveAlerts.map((a) => ({
    ...a,
    isRead: false,
  }));

  const combined = [...liveFormatted, ...formattedStored].slice(0, 25);
  const unreadCount = combined.filter((n) => !n.isRead).length;

  return sendSuccess(res, {
    message: 'Notifications fetched',
    data: {
      items: combined,
      unreadCount,
    },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (id.startsWith('live-')) {
    return sendSuccess(res, { message: 'Live alert acknowledged' });
  }
  const notification = await Notification.findByIdAndUpdate(
    id,
    { $addToSet: { readBy: req.user._id } },
    { new: true }
  );
  if (!notification) {
    throw new AppError('Notification not found', 404);
  }
  return sendSuccess(res, {
    message: 'Notification marked as read',
    data: notification,
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { isResolved: false, targetRoles: req.user.role },
    { $addToSet: { readBy: req.user._id } }
  );
  return sendSuccess(res, {
    message: 'All notifications marked as read',
  });
});
