import express from "express";
import { protect, requireTeacherOrAdmin } from "../middleware/authMiddleware.js";
import {
  saveResult,
  finalizeStudentExam,
  getResultsByExamId,
  getUserResults,
  toggleResultVisibility,
  getAllResults,
  publishExamResults,
  gradeTheoryResult,
} from "../controllers/resultController.js";

const resultRoutes = express.Router();

// All routes are protected
resultRoutes.use(protect);

// Save result
resultRoutes.post("/results", saveResult);
resultRoutes.post("/results/:examId/submit", finalizeStudentExam);

// Get all results (for teachers)
resultRoutes.get("/results/all", requireTeacherOrAdmin, getAllResults);

// Get results for a specific exam (for teachers)
resultRoutes.get("/results/exam/:examId", requireTeacherOrAdmin, getResultsByExamId);

// Get results for current user
resultRoutes.get("/results/user", getUserResults);
resultRoutes.post("/results/exam/:examId/publish", requireTeacherOrAdmin, publishExamResults);

resultRoutes.put(
  "/results/:resultId/grade-theory",
  requireTeacherOrAdmin,
  gradeTheoryResult
);

// Toggle result visibility
resultRoutes.put(
  "/results/:resultId/toggle-visibility",
  requireTeacherOrAdmin,
  toggleResultVisibility
);

export default resultRoutes;
