import asyncHandler from "express-async-handler";
import Question from "../models/quesModel.js";
import Exam from "../models/examModel.js";
import { universityFilterFor } from "../utils/universityAccess.js";
import { canAccessExam } from "../utils/groupAccess.js";

const getExamForQuestionEdit = async (examId, user, res) => {
  const exam = await Exam.findOne({ examId, ...universityFilterFor(user) });
  if (!exam || !(await canAccessExam(user, exam))) return null;
  if (user.role === "teacher" && exam.createdBy?.toString() !== user._id.toString()) {
    res.status(403);
    throw new Error("Only the teacher who created this exam can manage its questions.");
  }
  if (new Date(exam.liveDate).getTime() <= Date.now()) {
    res.status(409);
    throw new Error("Questions cannot be changed after an exam becomes available.");
  }
  if (!["mcq", "mixed"].includes(exam.examType)) {
    res.status(400);
    throw new Error("MCQ questions can only be managed for MCQ or mixed exams.");
  }
  return exam;
};

const normalizeQuestion = (input) => {
  const question = typeof input?.question === "string" ? input.question.trim() : "";
  const options = Array.isArray(input?.options)
    ? input.options.map((option) => ({
        optionText: typeof option?.optionText === "string" ? option.optionText.trim() : "",
        isCorrect: option?.isCorrect === true,
      }))
    : [];
  if (question.length < 1 || question.length > 5000) {
    return { error: "Question text must be between 1 and 5000 characters." };
  }
  if (options.length < 2 || options.length > 6 || options.some((option) => !option.optionText)) {
    return { error: "Provide between 2 and 6 non-empty answer options." };
  }
  if (options.filter((option) => option.isCorrect).length !== 1) {
    return { error: "Mark exactly one answer option as correct." };
  }
  return { question, options };
};

const getQuestionsByExamId = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  if (!examId) {
    res.status(400);
    throw new Error("examId is missing or invalid");
  }
  const exam = await Exam.findOne({ examId, ...universityFilterFor(req.user) });
  if (!exam || !(await canAccessExam(req.user, exam))) {
    res.status(404);
    throw new Error("Exam not found.");
  }
  const questions = await Question.find({ examId }).sort({ createdAt: 1 });
  if (req.user.role === "student") {
    res.status(200).json(
      questions.map((question) => ({
        ...question.toObject(),
        options: question.options.map((option) => ({
          _id: option._id,
          optionText: option.optionText,
        })),
      }))
    );
    return;
  }
  res.status(200).json(questions);
});

const createQuestion = asyncHandler(async (req, res) => {
  const examId = typeof req.body?.examId === "string" ? req.body.examId : "";
  const exam = await getExamForQuestionEdit(examId, req.user, res);
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  const normalized = normalizeQuestion(req.body);
  if (normalized.error) {
    res.status(400);
    throw new Error(normalized.error);
  }
  const question = await Question.create({
    ...normalized,
    ansmarks: Number.isFinite(Number(req.body.ansmarks)) && Number(req.body.ansmarks) > 0
      ? Number(req.body.ansmarks)
      : 1,
    examId,
  });
  exam.totalQuestions += 1;
  await exam.save();
  res.status(201).json(question);
});

const updateQuestion = asyncHandler(async (req, res) => {
  const examId = typeof req.body?.examId === "string" ? req.body.examId : "";
  const exam = await getExamForQuestionEdit(examId, req.user, res);
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found in your assigned student sections.");
  }
  const normalized = normalizeQuestion(req.body);
  if (normalized.error) {
    res.status(400);
    throw new Error(normalized.error);
  }
  const question = await Question.findOneAndUpdate(
    { _id: req.params.questionId, examId },
    {
      ...normalized,
      ansmarks: Number.isFinite(Number(req.body.ansmarks)) && Number(req.body.ansmarks) > 0
        ? Number(req.body.ansmarks)
        : 1,
    },
    { new: true, runValidators: true }
  );
  if (!question) {
    res.status(404);
    throw new Error("Question not found for this exam.");
  }
  res.status(200).json(question);
});

export { getQuestionsByExamId, createQuestion, updateQuestion };
