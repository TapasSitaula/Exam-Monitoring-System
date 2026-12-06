import mongoose from "mongoose";

const studentGroupMembershipSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    studentGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentGroup",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "blocked"],
      default: "pending",
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

studentGroupMembershipSchema.index({ studentId: 1, studentGroupId: 1 }, { unique: true });

const StudentGroupMembership = mongoose.model(
  "StudentGroupMembership",
  studentGroupMembershipSchema
);

export default StudentGroupMembership;
