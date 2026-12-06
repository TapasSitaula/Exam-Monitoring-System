import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import { createReadStream, promises as fs } from "fs";
import { pipeline } from "stream/promises";
import { randomUUID } from "crypto";
import EvidenceFile from "../models/evidenceFileModel.js";
import Exam from "../models/examModel.js";
import { belongsToUniversity, universityFilterFor } from "../utils/universityAccess.js";
import { canAccessExam, canAccessExamStudent } from "../utils/groupAccess.js";

const getEvidenceBucket = () => {
  if (!mongoose.connection.db) {
    throw new Error("Evidence storage is not connected to MongoDB.");
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "examEvidence",
  });
};

const storeEvidenceFile = async (req, { kind, evidenceType, contentType }) => {
  const bucket = getEvidenceBucket();
  const filename = `${randomUUID()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const uploadStream = bucket.openUploadStream(filename, {
    contentType,
    metadata: {
      examId: req.body.examId,
      testId: req.body.testId,
      studentId: req.user._id.toString(),
      universityId: req.user.universityId?.toString() || null,
      kind,
      evidenceType,
    },
  });

  try {
    await pipeline(createReadStream(req.file.path), uploadStream);
    const record = await EvidenceFile.create({
      fileId: uploadStream.id.toString(),
      examId: req.body.examId,
      testId: req.body.testId,
      studentId: req.user._id,
      universityId: req.user.universityId || null,
      kind,
      evidenceType,
      filename: req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_"),
      contentType,
    });
    return record;
  } catch (error) {
    await bucket.delete(uploadStream.id).catch(() => {});
    throw error;
  } finally {
    await fs.unlink(req.file.path).catch(() => {});
  }
};

const validateAttempt = async (req) => {
  if (typeof req.body.examId !== "string" || !req.body.examId.trim()) {
    return { status: 400, message: "examId is required." };
  }
  if (typeof req.body.testId !== "string" || !req.body.testId.trim()) {
    return { status: 400, message: "testId is required." };
  }
  if (req.user.role !== "student") {
    return { status: 403, message: "Only students can upload exam evidence." };
  }
  const exam = await Exam.findOne({
    examId: req.body.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    return { status: 404, message: "Exam not found in your assigned student sections." };
  }
  return null;
};

const uploadEvidenceArchive = asyncHandler(async (req, res) => {
  const validationError = await validateAttempt(req);
  if (validationError) {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    res.status(validationError.status);
    throw new Error(validationError.message);
  }
  if (!req.file || !req.file.originalname.toLowerCase().endsWith(".zip")) {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    res.status(400);
    throw new Error("Upload a ZIP evidence archive.");
  }
  if (req.file.mimetype !== "application/zip" && req.file.mimetype !== "application/x-zip-compressed") {
    await fs.unlink(req.file.path).catch(() => {});
    res.status(400);
    throw new Error("The evidence archive must be a ZIP file.");
  }

  const record = await storeEvidenceFile(req, {
    kind: "archive",
    contentType: "application/zip",
  });
  res.status(201).json({
    id: record._id,
    filename: record.filename,
    createdAt: record.createdAt,
  });
});

const uploadEvidenceScreenshot = asyncHandler(async (req, res) => {
  const validationError = await validateAttempt(req);
  if (validationError) {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    res.status(validationError.status);
    throw new Error(validationError.message);
  }
  if (!req.file || req.file.mimetype !== "image/jpeg") {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    res.status(400);
    throw new Error("Upload a JPEG evidence screenshot.");
  }
  const evidenceType = typeof req.body.evidenceType === "string" ? req.body.evidenceType : "";
  const allowedTypes = ["noFace", "multipleFace", "cellPhone", "prohibitedObject", "faceMismatch", "tabSwitch"];
  if (!allowedTypes.includes(evidenceType)) {
    await fs.unlink(req.file.path).catch(() => {});
    res.status(400);
    throw new Error("Invalid screenshot evidence type.");
  }

  const record = await storeEvidenceFile(req, {
    kind: "screenshot",
    evidenceType,
    contentType: "image/jpeg",
  });
  res.status(201).json({
    url: `/api/users/cheatingLogs/evidence/file/${record.fileId}`,
    type: evidenceType,
    detectedAt: record.createdAt,
  });
});

const listEvidenceFiles = asyncHandler(async (req, res) => {
  const { examId, testId } = req.params;
  const exam = await Exam.findOne({ examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  const files = await EvidenceFile.find({
    examId,
    testId,
    universityId: exam.universityId || null,
  }).sort({ createdAt: 1 }).lean();
  const visibleFiles = req.user.role === "admin"
    ? files
    : (
        await Promise.all(
          files.map(async (file) =>
            (await canAccessExamStudent(req.user, exam, file.studentId)) ? file : null
          )
        )
      ).filter(Boolean);
  res.status(200).json(
    visibleFiles.map(({ _id, fileId, kind, evidenceType, filename, contentType, createdAt }) => ({
      id: _id,
      fileId,
      kind,
      evidenceType,
      filename,
      contentType,
      createdAt,
    }))
  );
});

const downloadEvidenceFile = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher" && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Only teachers and administrators can download evidence.");
  }
  const record = await EvidenceFile.findOne({ fileId: req.params.fileId }).lean();
  if (!record) {
    res.status(404);
    throw new Error("Evidence file not found.");
  }
  if (!belongsToUniversity(req.user, record.universityId)) {
    res.status(404);
    throw new Error("Evidence file not found.");
  }
  const exam = await Exam.findOne({ examId: record.examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExamStudent(req.user, exam, record.studentId))) {
    res.status(404);
    throw new Error("Evidence file not found in your assigned student sections.");
  }

  res.setHeader("Content-Type", record.contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${record.filename.replace(/["\\]/g, "_")}"`
  );
  const downloadStream = getEvidenceBucket().openDownloadStream(new mongoose.Types.ObjectId(record.fileId));
  downloadStream.on("error", (error) => {
    if (!res.headersSent) res.status(404);
    res.end(error.message);
  });
  downloadStream.pipe(res);
});

const getImageEvidence = asyncHandler(async (req, res) => {
  const record = await EvidenceFile.findOne({
    fileId: req.params.fileId,
    kind: "screenshot",
  }).lean();
  if (!record) {
    res.status(404);
    throw new Error("Screenshot evidence not found.");
  }
  const exam = await Exam.findOne({ examId: record.examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Screenshot evidence not found in your assigned student sections.");
  }
  const hasGroupAccess = await canAccessExamStudent(req.user, exam, record.studentId);
  const isOwner =
    req.user.role === "student" &&
    record.studentId?.toString() === req.user._id.toString() &&
    hasGroupAccess;
  const isStaff =
    (req.user.role === "teacher" || req.user.role === "admin") &&
    hasGroupAccess;
  if (!isOwner && !isStaff) {
    res.status(403);
    throw new Error("You are not allowed to view this screenshot.");
  }
  res.setHeader("Content-Type", record.contentType);
  res.setHeader("Cache-Control", "private, no-store");
  getEvidenceBucket()
    .openDownloadStream(new mongoose.Types.ObjectId(record.fileId))
    .on("error", (error) => {
      if (!res.headersSent) res.status(404);
      res.end(error.message);
    })
    .pipe(res);
});

export {
  uploadEvidenceArchive,
  uploadEvidenceScreenshot,
  listEvidenceFiles,
  downloadEvidenceFile,
  getImageEvidence,
};
