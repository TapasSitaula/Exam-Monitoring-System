import asyncHandler from "express-async-handler";
import Exam from "./../models/examModel.js";
import Result from "./../models/resultModel.js";
import CodingQuestion from "./../models/codingQuestionModel.js";
import Question from "./../models/quesModel.js";
import { validateExamInput } from "../utils/examValidation.js";
import { universityFilterFor } from "../utils/universityAccess.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import Notification from "../models/notificationModel.js";
import ExamProgress from "../models/examProgressModel.js";
import recordUserActivity from "../utils/recordUserActivity.js";
import {
  canAccessStudentGroup,
  canAccessExam,
  canAccessExamStudent,
  getAccessibleStudentGroupIds,
} from "../utils/groupAccess.js";

// @desc Get all exams
// @route GET /api/exams
// @access Public
const getExams = asyncHandler(async (req, res) => {
  let filter = universityFilterFor(req.user);
  if (req.user.role !== "admin") {
    const groupIds = await getAccessibleStudentGroupIds(req.user);
    if (!groupIds?.length) {
      res.status(200).json([]);
      return;
    }
    filter = { ...filter, studentGroupIds: { $in: groupIds } };
  }
  const exams = await Exam.find(filter).sort({ createdAt: -1 });
  if (req.user.role !== "student") {
    res.status(200).json(exams);
    return;
  }

  const submittedExamIds = new Set(
    await Result.distinct("examId", {
      userId: req.user._id,
      submittedAt: { $ne: null },
    })
  );
  res.status(200).json(
    exams.map((exam) => ({
      ...exam.toObject(),
      isSubmitted: submittedExamIds.has(exam.examId),
    }))
  );
});

// @desc Create a new exam
// @route POST /api/exams
// @access Private (admin)
const createExam = asyncHandler(async (req, res) => {
  const validation = validateExamInput(req.body);
  if (validation.error) {
    res.status(400);
    throw new Error(validation.error);
  }

  const { codingQuestion, theoryQuestion, mcqQuestions, ...examFields } = validation.value;
  if (!req.user.universityId) {
    res.status(403);
    throw new Error("Ask an administrator to assign your account to a university before creating exams.");
  }
  const studentGroupIds = validation.value.studentGroupIds;
  if (!studentGroupIds.length) {
    res.status(400);
    throw new Error("Choose at least one student section for this exam.");
  }
  const groups = await StudentGroup.find({
    _id: { $in: studentGroupIds },
    universityId: req.user.universityId,
    isActive: true,
  });
  if (
    groups.length !== studentGroupIds.length ||
    !(await Promise.all(groups.map((group) => canAccessStudentGroup(req.user, group)))).every(Boolean)
  ) {
    res.status(403);
    throw new Error("One or more selected student sections are not in your teaching groups.");
  }
  const exam = new Exam({
    ...examFields,
    universityId: req.user.universityId,
    createdBy: req.user._id,
  });
  const createdExam = await exam.save();

  try {
    if (codingQuestion) {
      await CodingQuestion.create({
        ...codingQuestion,
        examId: createdExam.examId,
        teacher: req.user._id,
        universityId: req.user.universityId,
      });
    }
    if (theoryQuestion) {
      createdExam.theoryQuestion = theoryQuestion;
      await createdExam.save();
    }
    if (mcqQuestions.length > 0) {
      await Question.insertMany(
        mcqQuestions.map((question) => ({
          ...question,
          examId: createdExam.examId,
        }))
      );
    }
  } catch (error) {
    await Promise.all([
      Exam.deleteOne({ _id: createdExam._id }),
      CodingQuestion.deleteMany({ examId: createdExam.examId }),
      Question.deleteMany({ examId: createdExam.examId }),
    ]);
      throw error;
  }

  const memberships = await StudentGroupMembership.find({
    studentGroupId: { $in: studentGroupIds },
    status: "approved",
  }).select("studentId");
  const studentIds = [...new Set(memberships.map(({ studentId }) => studentId.toString()))];
  if (studentIds.length > 0) {
    await Notification.insertMany(
      studentIds.map((userId) => ({
        userId,
        type: "exam_published",
        title: "New exam assigned to your section",
        message: `${createdExam.examName} is available in your student section.`,
        href: "/exam",
        data: { examId: createdExam.examId, studentGroupIds },
      }))
    );
  }

  await recordUserActivity(req.user, "exam_created", `Created exam ${createdExam.examName}.`, {
    universityId: createdExam.universityId,
    examId: createdExam.examId,
  });
  res.status(201).json(createdExam);
});

const saveExamProgress = asyncHandler(async (req, res) => {
  if (req.user.role !== "student") {
    res.status(403);
    throw new Error("Only students can update exam progress.");
  }
  const exam = await Exam.findOne({ examId: req.params.examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student section.");
  }
  const testId = typeof req.body?.testId === "string" ? req.body.testId.trim() : "";
  const status = req.body?.status || "in_progress";
  const answeredCount = Number(req.body?.answeredCount);
  const totalCount = Number(req.body?.totalCount);
  if (
    !testId ||
    testId.length > 100 ||
    !["in_progress", "completed"].includes(status) ||
    !Number.isSafeInteger(answeredCount) ||
    answeredCount < 0 ||
    !Number.isSafeInteger(totalCount) ||
    totalCount < 1 ||
    answeredCount > totalCount
  ) {
    res.status(400);
    throw new Error("Provide valid attempt status and question progress.");
  }
  if (totalCount !== exam.totalQuestions) {
    res.status(400);
    throw new Error("Question total does not match this exam.");
  }

  const existing = await ExamProgress.findOne({
    examId: exam.examId,
    userId: req.user._id,
    testId,
  });
  if (existing?.status === "completed" && status !== "completed") {
    res.status(409);
    throw new Error("This exam attempt has already been completed.");
  }
  if (
    status === "completed" &&
    !(await Result.exists({
      examId: exam.examId,
      userId: req.user._id,
      submittedAt: { $ne: null },
    }))
  ) {
    res.status(409);
    throw new Error("Submit the exam before marking the attempt complete.");
  }
  const progress = await ExamProgress.findOneAndUpdate(
    { examId: exam.examId, userId: req.user._id, testId },
    {
      $set: {
        universityId: exam.universityId || null,
        status,
        answeredCount,
        totalCount,
        lastActivityAt: new Date(),
        ...(status === "completed" ? { completedAt: new Date() } : {}),
      },
      $setOnInsert: { startedAt: new Date() },
    },
    { upsert: true, new: true, runValidators: true },
  );
  if (!existing && status === "in_progress") {
    await recordUserActivity(req.user, "exam_started", `Started exam ${exam.examName}.`, {
      universityId: exam.universityId,
      examId: exam.examId,
    });
  }
  res.status(200).json({ id: progress._id, status: progress.status, lastActivityAt: progress.lastActivityAt });
});

const getExamProgress = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher" && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Only teachers and administrators can view live exam progress.");
  }
  const exam = await Exam.findOne({ examId: req.params.examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  const progressRecords = await ExamProgress.find({ examId: exam.examId })
    .populate("userId", "name")
    .sort({ lastActivityAt: -1 })
    .limit(500)
    .lean();
  const visibleRecords = req.user.role === "admin"
    ? progressRecords
    : (
        await Promise.all(
          progressRecords.map(async (progress) =>
            progress.userId && (await canAccessExamStudent(req.user, exam, progress.userId._id))
              ? progress
              : null,
          )
        )
      ).filter(Boolean);
  res.status(200).json(
    visibleRecords.map((progress) => ({
      _id: progress._id,
      studentId: progress.userId?._id,
      studentName: progress.userId?.name || "Student",
      status: progress.status,
      answeredCount: progress.answeredCount,
      totalCount: progress.totalCount,
      startedAt: progress.startedAt,
      lastActivityAt: progress.lastActivityAt,
      completedAt: progress.completedAt,
    })),
  );
});

const DeleteExamById = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await Exam.findOne({ examId, ...universityFilterFor(req.user) });
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found");
  }
  if (!(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student groups.");
  }
  if (
    req.user.role === "teacher" &&
    exam.createdBy?.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Only the teacher who created this exam can delete it.");
  }
  await exam.deleteOne();
  console.log("deleted exam", exam);
  res.status(200).json(exam);
});

const updateExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({
    examId: req.params.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found.");
  }
  if (!(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student groups.");
  }
  if (exam.createdBy?.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Only the teacher who created this exam can edit it.");
  }
  if (req.body?.basicOnly) {
    const liveDate = new Date(req.body.liveDate);
    const duration = Number(req.body.duration);
    if (
      !req.body.examName?.trim() ||
      !Number.isFinite(liveDate.getTime()) ||
      !Number.isSafeInteger(duration) ||
      duration < 1 ||
      !Array.isArray(req.body.studentGroupIds) ||
      req.body.studentGroupIds.length === 0
    ) {
      res.status(400);
      throw new Error("Provide a name, valid schedule, duration, and at least one section.");
    }
    const groups = await StudentGroup.find({
      _id: { $in: req.body.studentGroupIds },
      universityId: req.user.universityId,
      isActive: true,
    });
    if (
      groups.length !== req.body.studentGroupIds.length ||
      !(await Promise.all(groups.map((group) => canAccessStudentGroup(req.user, group)))).every(Boolean)
    ) {
      res.status(403);
      throw new Error("One or more selected student sections are not in your teaching groups.");
    }
    exam.examName = req.body.examName.trim();
    exam.duration = duration;
    exam.liveDate = liveDate;
    exam.deadDate = new Date(liveDate.getTime() + duration * 60_000);
    exam.studentGroupIds = req.body.studentGroupIds;
    await exam.save();
    res.status(200).json(exam);
    return;
  }

  const validation = validateExamInput(req.body);
  if (validation.error) {
    res.status(400);
    throw new Error(validation.error);
  }
  const { codingQuestion, theoryQuestion, mcqQuestions, ...examFields } = validation.value;
  const groups = await StudentGroup.find({
    _id: { $in: examFields.studentGroupIds },
    universityId: req.user.universityId,
    isActive: true,
  });
  if (
    !examFields.studentGroupIds.length ||
    groups.length !== examFields.studentGroupIds.length ||
    !(await Promise.all(groups.map((group) => canAccessStudentGroup(req.user, group)))).every(Boolean)
  ) {
    res.status(403);
    throw new Error("One or more selected student sections are not in your teaching groups.");
  }

  Object.assign(exam, examFields);
  await exam.save();
  await CodingQuestion.deleteMany({ examId: exam.examId });
  await Question.deleteMany({ examId: exam.examId });
  if (codingQuestion) {
    await CodingQuestion.create({
      ...codingQuestion,
      examId: exam.examId,
      teacher: req.user._id,
      universityId: req.user.universityId,
    });
  }
  if (mcqQuestions.length) {
    await Question.insertMany(mcqQuestions.map((question) => ({ ...question, examId: exam.examId })));
  }
  res.status(200).json(exam);
});

export { getExams, createExam, updateExam, saveExamProgress, getExamProgress, DeleteExamById };
