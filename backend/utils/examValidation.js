const EXAM_TYPES = new Set(["mcq", "coding", "theory", "mixed"]);

export const validateExamInput = (input = {}) => {
  const examName = typeof input.examName === "string" ? input.examName.trim() : "";
  const examType = input.examType || "mcq";
  const totalQuestions = Number(input.totalQuestions);
  const duration = Number(input.duration);
  const liveDate = new Date(input.liveDate);
  const deadDate = new Date(liveDate.getTime() + duration * 60_000);
  const question = typeof input.codingQuestion?.question === "string"
    ? input.codingQuestion.question.trim()
    : "";
  const description = typeof input.codingQuestion?.description === "string"
    ? input.codingQuestion.description.trim()
    : "";
  const theoryQuestion = typeof input.theoryQuestion?.question === "string"
    ? input.theoryQuestion.question.trim()
    : "";
  const theoryInstructions = typeof input.theoryQuestion?.instructions === "string"
    ? input.theoryQuestion.instructions.trim()
    : "";
  const mcqQuestions = Array.isArray(input.mcqQuestions) ? input.mcqQuestions : [];
  const studentGroupIds = Array.isArray(input.studentGroupIds)
    ? [...new Set(input.studentGroupIds.filter((id) => typeof id === "string"))]
    : [];

  if (!examName) return { error: "Exam name is required." };
  if (!EXAM_TYPES.has(examType)) return { error: "Choose a valid exam type." };
  if (!Number.isSafeInteger(totalQuestions) || totalQuestions < 1) {
    return { error: "Total questions must be a positive whole number." };
  }
  if (!Number.isSafeInteger(duration) || duration < 1) {
    return { error: "Exam duration must be a positive whole number of minutes." };
  }
  if (!Number.isFinite(liveDate.getTime()) || !Number.isFinite(deadDate.getTime()) || deadDate <= liveDate) {
    return { error: "Provide a valid exam start date and duration." };
  }
  if ((examType === "coding" || examType === "mixed") && (!question || !description)) {
    return { error: "Coding exams require a question and its description." };
  }
  if (examType === "theory" && (!theoryQuestion || !theoryInstructions)) {
    return { error: "Theory exams require a question and its instructions." };
  }
  if (examType === "mcq" || examType === "mixed") {
    if (mcqQuestions.length !== totalQuestions) {
      return { error: `Provide exactly ${totalQuestions} MCQ questions when creating this exam.` };
    }
    for (const mcq of mcqQuestions) {
      const options = Array.isArray(mcq?.options) ? mcq.options : [];
      if (typeof mcq?.question !== "string" || !mcq.question.trim()) {
        return { error: "Every MCQ question must have a question title." };
      }
      if (options.length < 2 || options.some((option) => typeof option?.optionText !== "string" || !option.optionText.trim())) {
        return { error: "Every MCQ question must include at least two answer options." };
      }
      if (options.filter((option) => option.isCorrect === true).length !== 1) {
        return { error: "Every MCQ question must have exactly one correct answer." };
      }
    }
  }

  return {
    value: {
      examName,
      examType,
      totalQuestions,
      duration,
      liveDate,
      deadDate,
      studentGroupIds,
      codingQuestion: examType === "coding" || examType === "mixed" ? { question, description } : null,
      theoryQuestion: examType === "theory" ? { question: theoryQuestion, instructions: theoryInstructions } : null,
      mcqQuestions: examType === "mcq" || examType === "mixed"
        ? mcqQuestions.map((mcq) => ({
            question: mcq.question.trim(),
            ansmarks: Number(mcq.ansmarks) > 0 ? Number(mcq.ansmarks) : 1,
            options: mcq.options.map((option) => ({
              optionText: option.optionText.trim(),
              isCorrect: option.isCorrect === true,
            })),
          }))
        : [],
    },
  };
};
