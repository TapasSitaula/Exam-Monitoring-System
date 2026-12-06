import asyncHandler from "express-async-handler";
import Notification from "../models/notificationModel.js";

const getNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json(notifications);
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) {
    res.status(404);
    throw new Error("Notification not found.");
  }
  res.status(200).json(notification);
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const readAt = new Date();
  const result = await Notification.updateMany(
    { userId: req.user._id, readAt: null },
    { $set: { readAt } },
  );
  res.status(200).json({
    message: "All notifications marked as read.",
    modifiedCount: result.modifiedCount,
  });
});

export { getNotifications, markNotificationRead, markAllNotificationsRead };
