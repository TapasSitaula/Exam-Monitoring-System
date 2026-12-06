import CodingQuestion from "../models/codingQuestionModel.js";
import Result from "../models/resultModel.js";
import Exam from "../models/examModel.js";
import asyncHandler from "express-async-handler";
import { execFile } from "child_process";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { universityFilterFor } from "../utils/universityAccess.js";
import { canAccessExam, getAccessibleStudentGroupIds } from "../utils/groupAccess.js";

const execFileAsync = promisify(execFile);

// Strip every submission except the requesting user's from a question doc.
// Prevents a student from ever receiving another student's code.
const sanitizeForStudent = (question, userId) => {
  const sanitized = question.toObject();
  const userIdStr = userId?.toString?.() || userId;
  sanitized.submittedAnswers = (sanitized.submittedAnswers || []).filter(
    (sub) => sub.userId && sub.userId.toString() === userIdStr
  );
  return sanitized;
};

const executeStudentCode = async (language, code) => {
  const supportedLanguages = {
    javascript: { command: "node", fileName: "script.js" },
    js: { command: "node", fileName: "script.js" },
    python: { command: "python", fileName: "script.py" },
    py: { command: "python", fileName: "script.py" },
    java: { command: "javac", fileName: "Main.java" },
  };

  const runtime = supportedLanguages[language];
  if (!runtime) {
    return {
      output: `Error: Unsupported language "${language}". Use JavaScript, Python, or Java.`,
      status: "error",
      executionTime: 0,
    };
  }

  const dir = mkdtempSync(path.join(os.tmpdir(), "exammonitor-code-"));
  const filePath = path.join(dir, runtime.fileName);
  writeFileSync(filePath, code, "utf8");

  const startTime = process.hrtime();

  try {
    if (language === "java") {
      try {
        await execFileAsync(runtime.command, [filePath], { cwd: dir, timeout: 5000, maxBuffer: 1024 * 1024 });
      } catch (compileError) {
        const errorText = compileError.stderr || compileError.message || "Java compilation failed.";
        return {
          output: `Error: ${String(errorText).trim()}`,
          status: "error",
          executionTime: executionTimeInMs(startTime),
        };
      }

      const javaResult = await execFileAsync("java", ["-cp", dir, "Main"], { cwd: dir, timeout: 5000, maxBuffer: 1024 * 1024 });
      return {
        output: String(javaResult.stdout || ""),
        status: "success",
        executionTime: executionTimeInMs(startTime),
      };
    }

    const { stdout, stderr } = await execFileAsync(runtime.command, [filePath], {
      cwd: dir,
      timeout: 5000,
      maxBuffer: 1024 * 1024,
    });

    if (stderr && String(stderr).trim()) {
      return {
        output: String(stderr).trim(),
        status: "error",
        executionTime: executionTimeInMs(startTime),
      };
    }

    return {
      output: String(stdout || ""),
      status: "success",
      executionTime: executionTimeInMs(startTime),
    };
  } catch (error) {
    const details = error.stderr || error.stdout || error.message || "Execution failed.";
    return {
      output: `Error: ${String(details).trim()}`,
      status: "error",
      executionTime: executionTimeInMs(startTime),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const executionTimeInMs = (startTime) => {
  const diff = process.hrtime(startTime);
  return (diff[0] * 1e9 + diff[1]) / 1e6;
};

// @desc    Submit a coding answer
// @route   POST /api/coding/submit
// @access  Private (Student)
const submitCodingAnswer = asyncHandler(async (req, res) => {
  const { questionId, code, language } = req.body;

  if (req.user.role !== "student") {
    res.status(403);
    throw new Error("Only students can submit coding answers.");
  }
  if (!code || !language || !questionId) {
    res.status(400);
    throw new Error("Please provide all required fields");
  }

  // Find the existing question
  const question = await CodingQuestion.findOne({
    _id: questionId,
    ...universityFilterFor(req.user),
  });
  if (!question) {
    res.status(404);
    throw new Error("Question not found");
  }

  const exam = await Exam.findOne({
    examId: question.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  const examResult = await Result.findOne({
    examId: question.examId,
    userId: req.user._id,
    universityId: exam.universityId || null,
  });
  if (!examResult) {
    res.status(409);
    throw new Error("Save your exam answers before submitting code.");
  }
  if (examResult.submittedAt) {
    res.status(409);
    throw new Error("This exam has already been submitted.");
  }

  const existingSubmission = question.submittedAnswers.some(
    (submission) => submission.userId?.toString() === req.user._id.toString()
  );
  if (existingSubmission) {
    const savedSubmission = question.submittedAnswers.find(
      (submission) => submission.userId?.toString() === req.user._id.toString()
    );
    if (savedSubmission.code !== code || savedSubmission.language !== language) {
      res.status(409);
      throw new Error("A coding answer has already been submitted for this exam.");
    }
    res.status(200).json({
      success: true,
      duplicate: true,
      data: sanitizeForStudent(question, req.user._id),
    });
    return;
  }

  // Preserve each student's first code submission.
  question.submittedAnswers.push({
    userId: req.user._id,
    code,
    language,
    status: "pending", // Initial status
    executionTime: 0, // Will be updated after execution
  });

  // Save the updated question
  await question.save();

  // Never return other students' submissions in the response.
  res.status(200).json({
    success: true,
    data: sanitizeForStudent(question, req.user._id),
  });
});

// @desc    Create a new coding question
// @route   POST /api/coding/question
// @access  Private (Teacher)
const createCodingQuestion = asyncHandler(async (req, res) => {
  const { question, description, examId } = req.body;
  console.log("Received coding question data:", {
    question,
    description,
    examId,
  });

  if (!question || !description || !examId) {
    const missingFields = [];
    if (!question) missingFields.push("question");
    if (!description) missingFields.push("description");
    if (!examId) missingFields.push("examId");

    res.status(400);
    throw new Error(`Missing required fields: ${missingFields.join(", ")}`);
  }

  if (!req.user.universityId) {
    res.status(403);
    throw new Error("Ask an administrator to assign your account to a university before creating coding questions.");
  }
  const exam = await Exam.findOne({
    examId: examId.toString(),
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  if (exam.createdBy?.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Only the teacher who created this exam can add its coding question.");
  }

  const existingQuestion = await CodingQuestion.findOne({
    examId: examId.toString(),
    ...universityFilterFor(req.user),
  });
  if (existingQuestion) {
    res.status(409);
    throw new Error(`A coding question already exists for exam: ${examId}`);
  }

  const newQuestion = await CodingQuestion.create({
    question,
    description,
    examId: examId.toString(),
    teacher: req.user._id,
    universityId: req.user.universityId,
  });

  res.status(201).json({
    success: true,
    data: newQuestion,
  });
});

// @desc    Update a coding question
// @route   PUT /api/coding/question/:questionId
// @access  Private (Teacher)
const updateCodingQuestion = asyncHandler(async (req, res) => {
  const { questionId } = req.params;
  const { question, description } = req.body;

  if (!questionId) {
    return res.status(400).json({ success: false, message: "Question ID is required" });
  }

  if (!question || !description) {
    res.status(400);
    throw new Error("Question and description are required.");
  }

  const existingQuestion = await CodingQuestion.findOne({
    _id: questionId,
    ...universityFilterFor(req.user),
  });
  if (!existingQuestion) {
    res.status(404);
    throw new Error("Coding question not found.");
  }
  const exam = await Exam.findOne({
    examId: existingQuestion.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Coding question not found in your assigned student sections.");
  }
  if (exam.createdBy?.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Only the teacher who created this exam can edit its coding question.");
  }
  if (new Date(exam.liveDate).getTime() <= Date.now()) {
    res.status(409);
    throw new Error("Coding questions cannot be changed after an exam becomes available.");
  }

  existingQuestion.question = String(question).trim();
  existingQuestion.description = String(description).trim();

  const updatedQuestion = await existingQuestion.save();
  res.status(200).json({
    success: true,
    data: updatedQuestion,
  });
});

// @desc    Get all coding questions
// @route   GET /api/coding/questions
// @access  Private
const getCodingQuestions = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const exams = req.user.role === "admin"
    ? await Exam.find(universityFilterFor(req.user)).select("examId")
    : groupIds?.length
      ? await Exam.find({
          ...universityFilterFor(req.user),
          studentGroupIds: { $in: groupIds },
        }).select("examId")
      : [];
  const examIds = exams.map((exam) => exam.examId);
  const questions = examIds.length === 0 ? [] : await CodingQuestion.find({
    ...universityFilterFor(req.user),
    examId: { $in: examIds },
  })
    .select("-submittedAnswers") // Don't send other submissions
    .populate("teacher", "name email");

  res.status(200).json({
    success: true,
    count: questions.length,
    data: questions,
  });
});

// @desc    Get a single coding question
// @route   GET /api/coding/questions/:id
// @access  Private
const getCodingQuestion = asyncHandler(async (req, res) => {
  const question = await CodingQuestion.findOne({
    _id: req.params.id,
    ...universityFilterFor(req.user),
  }).populate(
    "teacher",
    "name email"
  );

  if (!question) {
    res.status(404);
    throw new Error("Question not found");
  }
  const exam = await Exam.findOne({
    examId: question.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Question not found in your assigned student sections.");
  }

  res.status(200).json({
    success: true,
    data: sanitizeForStudent(question, req.user._id),
  });
});

// @desc    Get coding questions by exam ID
// @route   GET /api/coding/questions/exam/:examId
// @access  Private
const getCodingQuestionsByExamId = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  if (!examId) {
    res.status(400);
    throw new Error("Exam ID is required");
  }

  const question = await CodingQuestion.findOne({
    examId: examId.toString(),
    ...universityFilterFor(req.user),
  });
  if (!question) {
    res.status(404);
    throw new Error(`No coding question found for exam: ${examId}`);
  }
  const exam = await Exam.findOne({
    examId: question.examId,
    ...universityFilterFor(req.user),
  });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Question not found in your assigned student sections.");
  }

  res.status(200).json({
    success: true,
    data: sanitizeForStudent(question, req.user._id),
  });
});


// @desc    Run coding answer
// @route   POST /api/coding/run
// @access  Private (Student)
const runCodingAnswer = asyncHandler(async (req, res) => {
  const { code, language } = req.body;

  if (!code || !language) {
    res.status(400);
    throw new Error("Please provide code and language");
  }

  const result = await executeStudentCode(String(language).toLowerCase(), String(code));

  res.status(200).json({
    success: true,
    data: {
      output: result.output,
      executionTime: result.executionTime,
      status: result.status,
    },
  });
});

export {
  executeStudentCode,
  runCodingAnswer,
  submitCodingAnswer,
  createCodingQuestion,
  updateCodingQuestion,
  getCodingQuestions,
  getCodingQuestion,
  getCodingQuestionsByExamId,
};
