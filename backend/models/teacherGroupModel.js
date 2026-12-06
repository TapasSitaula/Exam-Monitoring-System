import mongoose from "mongoose";

const teacherGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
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
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

teacherGroupSchema.index({ universityId: 1, name: 1 }, { unique: true });

const TeacherGroup = mongoose.model("TeacherGroup", teacherGroupSchema);

export default TeacherGroup;
