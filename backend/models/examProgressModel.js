import mongoose from "mongoose";

const examProgressSchema = new mongoose.Schema(
  {
    examId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      default: null,
      index: true,
    },
    testId: { type: String, required: true },
    status: { type: String, enum: ["in_progress", "completed"], default: "in_progress" },
    answeredCount: { type: Number, min: 0, required: true },
    totalCount: { type: Number, min: 1, required: true },
    startedAt: { type: Date, default: Date.now },
    lastActivityAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

examProgressSchema.index({ examId: 1, userId: 1, testId: 1 }, { unique: true });

const ExamProgress = mongoose.model("ExamProgress", examProgressSchema);

export default ExamProgress;
