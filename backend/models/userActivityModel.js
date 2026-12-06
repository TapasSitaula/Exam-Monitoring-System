import mongoose from "mongoose";

const userActivitySchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, enum: ["student", "teacher"], required: true, index: true },
    action: { type: String, required: true, index: true },
    summary: { type: String, required: true, maxlength: 300 },
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      default: null,
      index: true,
    },
    examId: { type: String, default: "" },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: "StudentGroup", default: null },
  },
  { timestamps: true },
);

userActivitySchema.index({ createdAt: -1 });

const UserActivity = mongoose.model("UserActivity", userActivitySchema);

export default UserActivity;
