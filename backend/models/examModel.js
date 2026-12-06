import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

const examSchema = mongoose.Schema(
  {
    examName: {
      type: String,
      required: true,
    },
    totalQuestions: {
      type: Number,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
    },
    examType: {
      type: String,
      enum: ["mcq", "coding", "theory", "mixed"],
      default: "mcq",
    },
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      default: null,
      index: true,
    },
    studentGroupIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "StudentGroup",
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    liveDate: {
      type: Date,
      required: true,
    },
    deadDate: {
      type: Date,
      required: true,
    },
    theoryQuestion: {
      question: { type: String, default: "" },
      instructions: { type: String, default: "" },
    },
    // Define examId field with UUID generation
    examId: {
      type: String,
      default: uuidv4, // Generate a new UUID for each document
      unique: true, // Ensure uniqueness of UUIDs
    },
  },
  {
    timestamps: true,
  }
);

examSchema.index({ studentGroupIds: 1 });

const Exam = mongoose.model("Exam", examSchema);

export default Exam;
