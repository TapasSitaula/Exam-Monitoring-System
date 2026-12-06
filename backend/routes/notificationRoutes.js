import express from "express";
import { protectOnboarding } from "../middleware/authMiddleware.js";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notificationController.js";

const notificationRoutes = express.Router();

notificationRoutes.use(protectOnboarding);
notificationRoutes.get("/", getNotifications);
notificationRoutes.put("/read-all", markAllNotificationsRead);
notificationRoutes.put("/:id/read", markNotificationRead);

export default notificationRoutes;
