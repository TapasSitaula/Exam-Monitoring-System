import mongoose from "mongoose";

const studentGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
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
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    joinCodeHash: { type: String, required: true, unique: true, select: false },
    codeHint: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

studentGroupSchema.index({ teacherGroupId: 1, name: 1 }, { unique: true });

const StudentGroup = mongoose.model("StudentGroup", studentGroupSchema);

export default StudentGroup;
