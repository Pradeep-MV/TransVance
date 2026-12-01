import Notification from '../models/Notification.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const role = req.user.role;
  const userId = req.user._id;

  const notifications = await Notification.find({
    isResolved: false,
    targetRoles: role,
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  const formatted = notifications.map((n) => ({
    ...n,
    isRead: (n.readBy || []).some((id) => String(id) === String(userId)),
  }));

  const unreadCount = formatted.filter((n) => !n.isRead).length;

  return sendSuccess(res, {
    message: 'Notifications fetched',
    data: {
      items: formatted,
      unreadCount,
    },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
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
