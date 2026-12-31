import asyncHandler from "express-async-handler";
import Result from "../models/resultModel.js";
import Exam from "../models/examModel.js";
import Question from "../models/quesModel.js";
import CodingQuestion from "../models/codingQuestionModel.js";
import CheatingLog from "../models/cheatingLogModel.js";
import Notification from "../models/notificationModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import recordUserActivity from "../utils/recordUserActivity.js";
import { calculateExamFairness } from "../utils/examFairness.js";
import { universityFilterFor } from "../utils/universityAccess.js";
import {
  canAccessExam,
  canAccessExamStudent,
  getAccessibleStudentGroupIds,
} from "../utils/groupAccess.js";

// Build a map of examId (UUID) -> exam document
const buildExamMap = async (exams) => {
  return new Map(exams.map((exam) => [exam.examId, exam]));
};

// Build a map of examId -> total possible marks (sum of question marks)
const buildPossibleMarksMap = async (examIds) => {
  const questions = examIds.length ? await Question.find({ examId: { $in: examIds } }) : [];
  const map = new Map();
  for (const q of questions) {
    map.set(q.examId, (map.get(q.examId) || 0) + (q.ansmarks || 1));
  }
  return map;
};

const getAccessibleExams = async (user) => {
  if (user.role === "admin") return Exam.find(universityFilterFor(user));
  const groupIds = await getAccessibleStudentGroupIds(user);
  if (!groupIds?.length) return [];
  return Exam.find({
    ...universityFilterFor(user),
    studentGroupIds: { $in: groupIds },
  });
};

// Attach display-friendly fields to a result document
const enrichResult = (result, examMap, possibleMarksMap) => {
  const exam = examMap.get(result.examId);
  const totalPossibleMarks = possibleMarksMap.get(result.examId) || 0;
  const obtainedMarks = (result.totalMarks || 0) + (result.codingMarks || 0);

  return {
    ...result.toObject(),
    examName: exam ? exam.examName : "Unknown Exam",
    examType: exam?.examType || "mcq",
    theoryQuestion: exam?.theoryQuestion || null,
    totalPossibleMarks,
    obtainedMarks,
  };
};

// Gather one student's coding submissions from the shared coding-question
// documents (each holds a submittedAnswers array for every student).
const collectStudentSubmissions = (codingQuestions, userId) => {
  const userIdStr = userId?.toString?.() || userId;

  return codingQuestions.flatMap((q) =>
    (q.submittedAnswers || [])
      .filter((sub) => {
        if (!sub || !sub.userId) return false;
        const subUserId = sub.userId._id || sub.userId;
        return subUserId.toString() === userIdStr;
      })
      .map((sub) => ({
        question: q.question,
        code: sub.code,
        language: sub.language,
        status: sub.status,
        executionTime: sub.executionTime,
      }))
  );
};

// @desc    Save exam result
// @route   POST /api/results
// @access  Private
const saveResult = asyncHandler(async (req, res) => {
  const { examId, answers = {}, theoryAnswer = "" } = req.body;

  if (req.user.role !== "student") {
    res.status(403);
    throw new Error("Only students can save exam answers.");
  }
  if (!examId) {
    res.status(400);
    throw new Error("Please provide examId");
  }

  const exam = await Exam.findOne({ examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }

  const existingResult = await Result.findOne({
    examId,
    userId: req.user._id,
    universityId: exam.universityId || null,
  });
  if (existingResult?.submittedAt) {
    res.status(409);
    throw new Error("This exam has already been submitted.");
  }

  // Get all questions for this exam to calculate marks
  const questions = await Question.find({ examId });

  // Calculate marks
  let totalMarks = 0;
  let correctAnswers = 0;

  for (const question of questions) {
    const userAnswer = answers[question._id.toString()];
    if (userAnswer) {
      const correctOption = question.options.find((opt) => opt.isCorrect);
      if (correctOption && correctOption._id.toString() === userAnswer) {
        totalMarks += question.ansmarks || 1;
        correctAnswers++;
      }
    }
  }

  // Calculate percentage
  const totalQuestions = questions.length;
  const percentage =
    totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;

  // Idempotent save: one result per (exam, user). Re-submissions (finish
  // early, timer expiry, auto-submit, last question) update the existing
  // document instead of creating duplicate result rows.
  let result = existingResult;

  if (result) {
    result.answers = new Map(Object.entries(answers));
    result.totalMarks = totalMarks;
    result.percentage = percentage;
    if (typeof theoryAnswer === "string") result.theoryAnswer = theoryAnswer.trim();
    await result.save();
  } else {
    result = await Result.create({
      examId,
      userId: req.user._id,
      universityId: exam.universityId || null,
      answers: new Map(Object.entries(answers)),
      theoryAnswer: typeof theoryAnswer === "string" ? theoryAnswer.trim() : "",
      totalMarks,
      percentage,
      showToStudent: false, // Default to false, teacher can change this
    });
  }

  res.status(200).json({
    success: true,
    data: result,
  });
});

const finalizeStudentExam = asyncHandler(async (req, res) => {
  if (req.user.role !== "student") {
    res.status(403);
    throw new Error("Only students can submit an exam.");
  }

  const exam = await Exam.findOne({ examId: req.params.examId, ...universityFilterFor(req.user) });
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  if (!(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  const result = await Result.findOne({
    examId: req.params.examId,
    userId: req.user._id,
    universityId: exam.universityId || null,
  });
  if (!result) {
    res.status(404);
    throw new Error("Save your exam answers before submitting.");
  }
  if (result.submittedAt) {
    res.status(409);
    throw new Error(
      "This exam has already been submitted."
    );
  }

  const cheatingLog = await CheatingLog.findOne({
    examId: req.params.examId,
    studentId: req.user._id,
    universityId: req.user.universityId || null,
  }).sort({ updatedAt: -1 });
  const fairness = calculateExamFairness(cheatingLog || {}, result.percentage);
  const finalizedResult = await Result.findOneAndUpdate(
    { _id: result._id, submittedAt: null },
    {
      $set: {
        submittedAt: new Date(),
        ...fairness,
      },
    },
    { new: true }
  );
  if (!finalizedResult) {
    res.status(409);
    throw new Error("This exam has already been submitted.");
  }
  await recordUserActivity(req.user, "exam_submitted", `Submitted exam ${exam.examName}.`, {
    universityId: exam.universityId,
    examId: exam.examId,
  });

  const studentGroups = await StudentGroup.find({
    _id: { $in: exam.studentGroupIds },
    isActive: true,
  }).select("teacherGroupId");
  const teacherMemberships = await TeacherGroupMembership.find({
    teacherGroupId: { $in: studentGroups.map((group) => group.teacherGroupId) },
    universityId: exam.universityId,
    status: "active",
  }).select("teacherId");
  const teacherIds = [...new Set(teacherMemberships.map(({ teacherId }) => teacherId.toString()))];
  if (teacherIds.length > 0) {
    await Notification.insertMany(
      teacherIds.map((userId) => ({
        userId,
        type: "exam_submitted",
        title: "Student submitted an exam",
        message: `${req.user.name} submitted ${exam.examName}.`,
        href: "/result",
        data: { examId: exam.examId, studentId: req.user._id.toString() },
      }))
    );
  }

  res.status(200).json({
    success: true,
    data: finalizedResult,
    fairness: {
      fairScore: fairness.fairScore,
      violationCount: fairness.violationCount,
      examStatus: fairness.examStatus,
      failureReason: fairness.failureReason,
      fairnessBreakdown: fairness.fairnessBreakdown,
    },
  });
});

// @desc    Get results for a specific exam (for teachers)
// @route   GET /api/results/exam/:examId
// @access  Private
const getResultsByExamId = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  if (req.user.role !== "teacher" && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Only teachers and administrators can view exam results.");
  }
  const exam = await Exam.findOne({ examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }

  // Get MCQ results
  const accessibleGroupIds = req.user.role === "admin"
    ? null
    : await getAccessibleStudentGroupIds(req.user);
  const accessibleStudentIds = accessibleGroupIds === null
    ? null
    : await StudentGroupMembership.distinct("studentId", {
        studentGroupId: { $in: (accessibleGroupIds || []).filter((id) =>
          exam.studentGroupIds.some((examGroupId) => examGroupId.toString() === id.toString())
        ) },
        status: "approved",
      });
  const results = await Result.find({
    examId,
    universityId: exam.universityId || null,
    ...(accessibleStudentIds ? { userId: { $in: accessibleStudentIds } } : {}),
  })
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  const [examMap, possibleMarksMap] = await Promise.all([
    buildExamMap([exam]),
    buildPossibleMarksMap([examId]),
  ]);

  // Get coding questions and submissions
  const codingQuestions = await CodingQuestion.find({
    examId,
    ...universityFilterFor(req.user),
  });

  // Combine MCQ and coding results
  const combinedResults = results.map((result) => ({
    ...enrichResult(result, examMap, possibleMarksMap),
    codingSubmissions: collectStudentSubmissions(codingQuestions, result.userId?._id || result.userId),
  }));

  res.status(200).json({
    success: true,
    data: combinedResults,
  });
});

// @desc    Get results for current user
// @route   GET /api/results/user
// @access  Private
const getUserResults = asyncHandler(async (req, res) => {
  const accessibleExams = await getAccessibleExams(req.user);
  const accessibleExamIds = accessibleExams.map((exam) => exam.examId);
  if (accessibleExamIds.length === 0) {
    res.status(200).json({ success: true, data: [] });
    return;
  }
  const results = await Result.find({
    userId: req.user._id,
    showToStudent: true, // Only show results that are marked as visible
    $or: [
      { resultReleaseAt: null },
      { resultReleaseAt: { $lte: new Date() } },
    ],
    examId: { $in: accessibleExamIds },
  }).sort({
    createdAt: -1,
  });

  const [examMap, possibleMarksMap] = await Promise.all([
    buildExamMap(accessibleExams),
    buildPossibleMarksMap(accessibleExamIds),
  ]);

  // Get coding submissions for each exam
  const resultsWithCoding = await Promise.all(
    results.map(async (result) => {
      const codingQuestions = await CodingQuestion.find({
        examId: result.examId,
        ...universityFilterFor(req.user),
        "submittedAnswers.userId": req.user._id,
      }).select("question submittedAnswers");

      return {
        ...enrichResult(result, examMap, possibleMarksMap),
        codingSubmissions: collectStudentSubmissions(codingQuestions, req.user._id),
      };
    })
  );

  res.status(200).json({
    success: true,
    data: resultsWithCoding,
  });
});

// @desc    Grade a submitted theory answer
// @route   PUT /api/results/:resultId/grade-theory
// @access  Private (Teacher or admin)
const gradeTheoryResult = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher" && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Only teachers and administrators can grade theory answers.");
  }

  const { theoryMarks, examStatus, feedback = "" } = req.body;
  const marks = Number(theoryMarks);
  if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
    res.status(400);
    throw new Error("Theory marks must be between 0 and 100.");
  }
  if (!["passed", "failed"].includes(examStatus)) {
    res.status(400);
    throw new Error("Choose pass or fail for the theory answer.");
  }
  if (typeof feedback !== "string" || feedback.trim().length > 2000) {
    res.status(400);
    throw new Error("Remark must be text no longer than 2000 characters.");
  }

  const result = await Result.findOne({
    _id: req.params.resultId,
    ...universityFilterFor(req.user),
  });
  if (!result) {
    res.status(404);
    throw new Error("Result not found.");
  }
  if (!result.submittedAt) {
    res.status(409);
    throw new Error("The student must submit the exam before it can be graded.");
  }

  const exam = await Exam.findOne({
    examId: result.examId,
    ...universityFilterFor(req.user),
  });
  if (
    !exam ||
    !["theory", "mixed"].includes(exam.examType) ||
    !result.theoryAnswer?.trim() ||
    !(await canAccessExamStudent(req.user, exam, result.userId))
  ) {
    res.status(404);
    throw new Error("Theory answer not found in your assigned student sections.");
  }

  result.theoryMarks = marks;
  result.theoryMaxMarks = 100;
  result.totalMarks = marks;
  result.percentage = marks;
  result.examStatus = examStatus;
  result.feedback = feedback.trim();
  result.failureReason = examStatus === "failed" ? feedback.trim() : "";
  result.gradedBy = req.user._id;
  result.gradedAt = new Date();
  await result.save();

  res.status(200).json({
    success: true,
    data: result,
  });
});

// @desc    Toggle showToStudent for a result
// @route   PUT /api/results/:resultId/toggle-visibility
// @access  Private (Teacher only)
const toggleResultVisibility = asyncHandler(async (req, res) => {
  const { resultId } = req.params;

  const result = await Result.findOne({
    _id: resultId,
    ...universityFilterFor(req.user),
  });
  if (!result) {
    res.status(404);
    throw new Error("Result not found");
  }
  const exam = await Exam.findOne({ examId: result.examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExamStudent(req.user, exam, result.userId))) {
    res.status(404);
    throw new Error("Result not found in your assigned student sections.");
  }

  result.showToStudent = !result.showToStudent;
  result.resultReleaseAt = result.showToStudent ? new Date() : null;
  await result.save();

  res.status(200).json({
    success: true,
    data: result,
  });
});

const publishExamResults = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({
    examId: req.params.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }

  const requestedReleaseAt = req.body?.releaseAt
    ? new Date(req.body.releaseAt)
    : new Date();
  if (Number.isNaN(requestedReleaseAt.getTime())) {
    res.status(400);
    throw new Error("Enter a valid result publication time.");
  }
  const releaseAt = requestedReleaseAt < new Date() ? new Date() : requestedReleaseAt;

  let accessibleStudentIds = null;
  if (req.user.role !== "admin") {
    const accessibleGroupIds = await getAccessibleStudentGroupIds(req.user);
    const examGroupIds = (accessibleGroupIds || []).filter((groupId) =>
      exam.studentGroupIds.some((examGroupId) => examGroupId.toString() === groupId.toString())
    );
    accessibleStudentIds = examGroupIds.length
      ? await StudentGroupMembership.distinct("studentId", {
          studentGroupId: { $in: examGroupIds },
          status: "approved",
        })
      : [];
  }

  const resultFilter = {
    examId: exam.examId,
    universityId: exam.universityId || null,
    submittedAt: { $ne: null },
    ...(accessibleStudentIds ? { userId: { $in: accessibleStudentIds } } : {}),
  };
  const results = await Result.find(resultFilter).select("userId");
  await Result.updateMany(resultFilter, {
    $set: { showToStudent: true, resultReleaseAt: releaseAt },
  });

  const studentIds = [...new Set(results.map((result) => result.userId.toString()))];
  if (studentIds.length) {
    const releaseMessage = releaseAt > new Date()
      ? `Your result for ${exam.examName} will be available at ${releaseAt.toLocaleString()}.`
      : `Your result for ${exam.examName} has been published and is now available.`;
    await Notification.insertMany(
      studentIds.map((userId) => ({
        userId,
        type: "result_published",
        title: releaseAt > new Date() ? "Exam result scheduled" : "Exam result published",
        message: releaseMessage,
        href: "/result",
        data: { examId: exam.examId, releaseAt: releaseAt.toISOString() },
      }))
    );
  }

  res.status(200).json({
    success: true,
    publishedCount: results.length,
    releaseAt,
    message: results.length
      ? `Results scheduled for ${results.length} student${results.length === 1 ? "" : "s"}.`
      : "No submitted results are available to publish for this exam.",
  });
});

// @desc    Get all results (for teachers)
// @route   GET /api/results/all
// @access  Private (Teacher only)
const getAllResults = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher" && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Not authorized to view all results.");
  }

  const accessibleExams = await getAccessibleExams(req.user);
  const accessibleExamIds = accessibleExams.map((exam) => exam.examId);
  const accessibleGroupIds = req.user.role === "admin"
    ? null
    : await getAccessibleStudentGroupIds(req.user);
  const accessibleStudentIds = accessibleGroupIds === null
    ? null
    : await StudentGroupMembership.distinct("studentId", {
        studentGroupId: { $in: accessibleGroupIds || [] },
        status: "approved",
      });
  const results = accessibleExamIds.length === 0 ? [] : await Result.find({
    ...universityFilterFor(req.user),
    examId: { $in: accessibleExamIds },
    ...(accessibleStudentIds ? { userId: { $in: accessibleStudentIds } } : {}),
  })
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  const [examMap, possibleMarksMap] = await Promise.all([
    buildExamMap(accessibleExams),
    buildPossibleMarksMap(accessibleExamIds),
  ]);

  // Get coding questions and submissions
  const codingQuestions = accessibleExamIds.length === 0 ? [] : await CodingQuestion.find({
    ...universityFilterFor(req.user),
    examId: { $in: accessibleExamIds },
  });

  const visibleResults = req.user.role === "admin"
    ? results
    : (
        await Promise.all(
          results.map(async (result) => {
            const exam = accessibleExams.find((item) => item.examId === result.examId);
            return (await canAccessExamStudent(req.user, exam, result.userId)) ? result : null;
          })
        )
      ).filter(Boolean);

  // Combine MCQ and coding results
  const combinedResults = visibleResults.map((result) => ({
    ...enrichResult(result, examMap, possibleMarksMap),
    codingSubmissions: collectStudentSubmissions(codingQuestions, result.userId?._id || result.userId),
  }));

  res.status(200).json({
    success: true,
    data: combinedResults,
  });
});

export {
  saveResult,
  finalizeStudentExam,
  getResultsByExamId,
  getUserResults,
  toggleResultVisibility,
  publishExamResults,
  getAllResults,
  gradeTheoryResult,
};
