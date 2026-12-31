import test from "node:test";
import assert from "node:assert/strict";
import { validateExamInput } from "../utils/examValidation.js";

const validExam = {
  examName: "  Algebra test ",
  examType: "mcq",
  totalQuestions: "1",
  duration: "30",
  liveDate: "2027-01-01T10:00:00.000Z",
  deadDate: "2027-01-01T11:00:00.000Z",
  mcqQuestions: [
    {
      question: "What is 2 + 2?",
      ansmarks: 1,
      options: [
        { optionText: "3", isCorrect: false },
        { optionText: "4", isCorrect: true },
      ],
    },
  ],
};

test("normalizes MCQ exams without requiring coding question data", () => {
  const result = validateExamInput(validExam);

  assert.equal(result.error, undefined);
  assert.equal(result.value.examName, "Algebra test");
  assert.equal(result.value.totalQuestions, 1);
  assert.equal(result.value.examType, "mcq");
  assert.equal(result.value.codingQuestion, null);
});

test("requires a question and description for coding and mixed exams", () => {
  const missingCodingQuestion = validateExamInput({ ...validExam, examType: "coding" });
  assert.equal(missingCodingQuestion.error, "Coding exams require a question and its description.");

  const validCodingExam = validateExamInput({
    ...validExam,
    examType: "mixed",
    codingQuestion: { question: "  Reverse a string ", description: " Return the result " },
  });
  assert.equal(validCodingExam.error, undefined);
  assert.deepEqual(validCodingExam.value.codingQuestion, {
    question: "Reverse a string",
    description: "Return the result",
  });
});

test("requires a theory question and instructions for theory exams", () => {
  const missingTheoryDetails = validateExamInput({
    ...validExam,
    examType: "theory",
  });
  assert.equal(missingTheoryDetails.error, "Theory exams require a question and its instructions.");

  const validTheoryExam = validateExamInput({
    ...validExam,
    examType: "theory",
    theoryQuestion: {
      question: "  Explain photosynthesis ",
      instructions: "  Use your own words ",
    },
  });
  assert.equal(validTheoryExam.error, undefined);
  assert.deepEqual(validTheoryExam.value.theoryQuestion, {
    question: "Explain photosynthesis",
    instructions: "Use your own words",
  });
});

test("rejects invalid counts and exam types, and derives the end date from duration", () => {
  assert.ok(validateExamInput({ ...validExam, totalQuestions: "1.5" }).error);
  assert.ok(validateExamInput({ ...validExam, duration: "0" }).error);
  assert.ok(validateExamInput({ ...validExam, examType: "unknown" }).error);
  const calculatedEndTime = validateExamInput({
    ...validExam,
    deadDate: "invalid-caller-supplied-value",
  });
  assert.equal(calculatedEndTime.error, undefined);
  assert.equal(calculatedEndTime.value.deadDate.toISOString(), "2027-01-01T10:30:00.000Z");
  assert.ok(validateExamInput({ ...validExam, liveDate: "not-a-date" }).error);
});
