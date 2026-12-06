import express from "express";
import {
  authUser,
  verifyFaceForPasswordReset,
  resetPassword,
  getUserProfile,
  logoutUser,
  registerUser,
  updateUserProfile,
  uploadProfilePicture,
  getPendingStudents,
  approveStudent,
  blockStudent,
  getManagedAccounts,
  createManagedAccount,
  updateManagedAccount,
  deleteManagedAccount,
} from "../controllers/userController.js";
import { protect, protectOnboarding, requireTeacher } from "../middleware/authMiddleware.js";
import profileUpload from "../middleware/profileUpload.js";
import { createExam, getExams } from "../controllers/examController.js";
const userRoutes = express.Router();
userRoutes.post("/", registerUser);
userRoutes.post("/auth", authUser);
userRoutes.post("/auth/admin", authUser);
userRoutes.post("/password/verify-face", verifyFaceForPasswordReset);
userRoutes.post("/password/reset", resetPassword);
userRoutes.post("/logout", logoutUser);
userRoutes.post("/register", registerUser);
// protecting profile route using auth middleware protect
userRoutes
  .route("/profile")
  .get(protectOnboarding, getUserProfile)
  .put(protectOnboarding, updateUserProfile);
userRoutes.post(
  "/profile/photo",
  protectOnboarding,
  profileUpload.single("photo"),
  uploadProfilePicture
);
// Teacher-only student approval endpoints
userRoutes.get("/students/pending", protect, requireTeacher, getPendingStudents);
userRoutes.put("/students/:id/approve", protect, requireTeacher, approveStudent);
userRoutes.put("/students/:id/block", protect, requireTeacher, blockStudent);
userRoutes
  .route("/accounts")
  .get(protect, requireTeacher, getManagedAccounts)
  .post(protect, requireTeacher, createManagedAccount);
userRoutes
  .route("/accounts/:id")
  .put(protect, requireTeacher, updateManagedAccount)
  .delete(protect, requireTeacher, deleteManagedAccount);

export default userRoutes;
