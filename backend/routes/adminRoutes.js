import express from "express";
import {
  registerFirstAdmin,
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  getUniversities,
  getUnassignedLegacyExams,
  assignLegacyExam,
  createUniversity,
  updateUniversity,
  createAdditionalAdmin,
  getAdminFaceReviewPhoto,
  approveAdditionalAdmin,
  triggerUserPasswordReset,
  getAdminActivity,
  getAdminActivityLogs,
} from "../controllers/adminController.js";
import {
  createTeacherGroup,
  getAdminTeacherGroups,
  inviteTeacherToGroup,
  adminRotateStudentGroupCode,
} from "../controllers/groupController.js";
import { protect, requireAdmin } from "../middleware/authMiddleware.js";

const adminRoutes = express.Router();

adminRoutes.post("/bootstrap", registerFirstAdmin);
adminRoutes.use(protect, requireAdmin);
adminRoutes.get("/users", getAdminUsers);
adminRoutes.post("/users", createAdminUser);
adminRoutes.put("/users/:id", updateAdminUser);
adminRoutes.delete("/users/:id", deleteAdminUser);
adminRoutes.get("/universities", getUniversities);
adminRoutes.post("/universities", createUniversity);
adminRoutes.put("/universities/:id", updateUniversity);
adminRoutes.get("/legacy-exams", getUnassignedLegacyExams);
adminRoutes.put("/legacy-exams/:id/university", assignLegacyExam);
adminRoutes.post("/admins", createAdditionalAdmin);
adminRoutes.get("/admins/:id/face-review-photo", getAdminFaceReviewPhoto);
adminRoutes.put("/admins/:id/approve", approveAdditionalAdmin);
adminRoutes.post("/users/:id/password-reset", triggerUserPasswordReset);
adminRoutes.get("/activity", getAdminActivity);
adminRoutes.get("/activity/logs", getAdminActivityLogs);
adminRoutes.get("/teacher-groups", getAdminTeacherGroups);
adminRoutes.post("/teacher-groups", createTeacherGroup);
adminRoutes.post("/teacher-groups/:groupId/invitations", inviteTeacherToGroup);
adminRoutes.put("/sections/:groupId/code", adminRotateStudentGroupCode);

export default adminRoutes;
