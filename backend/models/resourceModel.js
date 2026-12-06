import mongoose from "mongoose";

const resourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    url: { type: String, default: "", trim: true, maxlength: 2048 },
    fileId: { type: String, default: "" },
    fileName: { type: String, default: "" },
    contentType: { type: String, default: "" },
    fileSize: { type: Number, default: 0 },
    teacherGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TeacherGroup",
      required: true,
    },
    studentGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentGroup",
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
  },
  { timestamps: true }
);

resourceSchema.index({ studentGroupId: 1, createdAt: -1 });

const Resource = mongoose.model("Resource", resourceSchema);

export default Resource;
