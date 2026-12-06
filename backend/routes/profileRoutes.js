import express from "express";
import {
  getAdminFeedbackProfiles,
  getPeerProfile,
  getProfilePeers,
  submitAdminFeedback,
  submitProfileFeedback,
} from "../controllers/profileController.js";
import { protect, requireAdmin } from "../middleware/authMiddleware.js";

const profileRoutes = express.Router();

profileRoutes.get("/", protect, getProfilePeers);
profileRoutes.get("/admin", protect, requireAdmin, getAdminFeedbackProfiles);
profileRoutes.post("/:userId/admin-feedback", protect, requireAdmin, submitAdminFeedback);
profileRoutes.get("/:userId", protect, getPeerProfile);
profileRoutes.post("/:userId/feedback", protect, submitProfileFeedback);

export default profileRoutes;
