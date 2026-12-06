import express from "express";
import { protect, protectOnboarding, requireAdmin, requireTeacher } from "../middleware/authMiddleware.js";
import {
  approveGroupStudent,
  createStudentGroup,
  getMyGroups,
  getPendingGroupStudents,
  joinStudentGroup,
  joinUniversity,
  rotateStudentGroupCode,
} from "../controllers/groupController.js";

const groupRoutes = express.Router();

groupRoutes.get("/mine", protectOnboarding, getMyGroups);
groupRoutes.post("/join-university", protectOnboarding, joinUniversity);
groupRoutes.post("/join", protectOnboarding, joinStudentGroup);
groupRoutes.post("/", protect, requireTeacher, createStudentGroup);
groupRoutes.put("/:groupId/code", protect, requireTeacher, rotateStudentGroupCode);
groupRoutes.get("/pending-students", protect, requireTeacher, getPendingGroupStudents);
groupRoutes.get("/:groupId/pending-students", protect, requireTeacher, getPendingGroupStudents);
groupRoutes.put("/memberships/:membershipId/approve", protect, requireTeacher, approveGroupStudent);

export default groupRoutes;
