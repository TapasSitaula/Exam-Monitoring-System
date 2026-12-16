import mongoose from "mongoose";

const teacherGroupMembershipSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    teacherGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TeacherGroup",
      required: true,
      index: true,
    },
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      required: true,
      index: true,
    },
    inviteCodeHash: { type: String, select: false },
    codeHint: { type: String, default: "" },
    status: { type: String, enum: ["invited", "active"], default: "invited" },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true, autoIndex: false }
);

teacherGroupMembershipSchema.index(
  { inviteCodeHash: 1 },
  { unique: true, sparse: true }
);
teacherGroupMembershipSchema.index({ teacherId: 1, teacherGroupId: 1 }, { unique: true });

const TeacherGroupMembership = mongoose.model(
  "TeacherGroupMembership",
  teacherGroupMembershipSchema
);

export default TeacherGroupMembership;
