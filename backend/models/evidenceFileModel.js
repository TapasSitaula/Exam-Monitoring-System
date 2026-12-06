import mongoose from "mongoose";

const evidenceFileSchema = new mongoose.Schema(
  {
    fileId: { type: String, required: true, unique: true },
    examId: { type: String, required: true, index: true },
    testId: { type: String, required: true, index: true },
    studentId: {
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
    kind: { type: String, enum: ["archive", "screenshot"], required: true },
    evidenceType: { type: String, default: "" },
    filename: { type: String, required: true },
    contentType: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

evidenceFileSchema.index({ examId: 1, testId: 1, kind: 1 });

const EvidenceFile = mongoose.model("EvidenceFile", evidenceFileSchema);

export default EvidenceFile;
