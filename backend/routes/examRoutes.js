import express from "express";

import { protect, requireTeacher, requireTeacherOrAdmin } from "../middleware/authMiddleware.js";
import {
  createExam,
  updateExam,
  DeleteExamById,
  getExams,
  saveExamProgress,
  getExamProgress,
} from "../controllers/examController.js";
import {
  createQuestion,
  getQuestionsByExamId,
  updateQuestion,
} from "../controllers/quesController.js";
import {
  getCheatingLogsByExamId,
  saveCheatingLog,
  saveTabSwitchEvent,
} from "../controllers/cheatingLogController.js";
import {
  downloadEvidenceFile,
  getImageEvidence,
  listEvidenceFiles,
  uploadEvidenceArchive,
  uploadEvidenceScreenshot,
} from "../controllers/evidenceController.js";
import multer from "multer";
import os from "os";
const examRoutes = express.Router();
const evidenceUpload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 500 * 1024 * 1024 },
});

// protecting Exam route using auth middleware protect /api/users/
examRoutes.route("/exam").get(protect, getExams).post(protect, requireTeacher, createExam);
examRoutes.post("/exam/:examId/progress", protect, saveExamProgress);
examRoutes.get("/exam/:examId/progress", protect, requireTeacherOrAdmin, getExamProgress);
examRoutes
  .route("/exam/questions")
  .post(protect, requireTeacher, createQuestion);
examRoutes
  .route("/exam/questions/:questionId")
  .put(protect, requireTeacher, updateQuestion);
examRoutes.route("/exam/questions/:examId").get(protect, getQuestionsByExamId);
examRoutes.route("/cheatingLogs/tab-switch").post(protect, saveTabSwitchEvent);
examRoutes.post("/cheatingLogs/evidence", protect, evidenceUpload.single("archive"), uploadEvidenceArchive);
examRoutes.post(
  "/cheatingLogs/evidence/screenshots",
  protect,
  evidenceUpload.single("image"),
  uploadEvidenceScreenshot
);
examRoutes.get("/cheatingLogs/evidence/download/:fileId", protect, requireTeacherOrAdmin, downloadEvidenceFile);
examRoutes.get("/cheatingLogs/evidence/file/:fileId", protect, getImageEvidence);
examRoutes.get(
  "/cheatingLogs/evidence/:examId/:testId",
  protect,
  requireTeacherOrAdmin,
  listEvidenceFiles
);
examRoutes.route("/cheatingLogs/:examId").get(protect, requireTeacherOrAdmin, getCheatingLogsByExamId);
examRoutes.route("/cheatingLogs/").post(protect, saveCheatingLog);
examRoutes
  .route("/exam/:examId")
  .put(protect, requireTeacherOrAdmin, updateExam)
  .post(protect, requireTeacherOrAdmin, DeleteExamById);

export default examRoutes;
