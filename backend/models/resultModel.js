import mongoose from "mongoose";

const resultSchema = mongoose.Schema(
  {
    examId: {
      type: String,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      default: null,
      index: true,
    },
    answers: {
      type: Map,
      of: String,
      default: {},
    },
    theoryAnswer: {
      type: String,
      default: "",
    },
    theoryMarks: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    theoryMaxMarks: {
      type: Number,
      default: 100,
      min: 1,
      max: 100,
    },
    totalMarks: {
      type: Number,
      required: true,
      default: 0,
    },
    percentage: {
      type: Number,
      required: true,
      default: 0,
    },
    showToStudent: {
      type: Boolean,
      default: false,
    },
    resultReleaseAt: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    fairScore: {
      type: Number,
      default: 100,
      min: 0,
      max: 100,
    },
    violationCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    fairnessPassed: {
      type: Boolean,
      default: true,
    },
    examStatus: {
      type: String,
      enum: ["pending", "passed", "failed"],
      default: "pending",
    },
    failureReason: {
      type: String,
      default: "",
    },
    fairnessBreakdown: [
      {
        key: String,
        rule: String,
        count: Number,
        pointsLost: Number,
      },
    ],
    codingMarks: {
      type: Number,
      default: 0,
    },
    totalScore: {
      type: Number,
      default: 0,
    },
    feedback: {
      type: String,
      default: "",
    },
    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    gradedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

resultSchema.index({ examId: 1, universityId: 1 });
resultSchema.index({ userId: 1, showToStudent: 1, createdAt: -1 });

const Result = mongoose.model("Result", resultSchema);
export default Result;
