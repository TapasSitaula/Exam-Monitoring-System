import mongoose from "mongoose";

const profileFeedbackSchema = new mongoose.Schema(
  {
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    feedback: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true },
);

profileFeedbackSchema.index({ reviewerId: 1, targetId: 1 }, { unique: true });

const ProfileFeedback = mongoose.model("ProfileFeedback", profileFeedbackSchema);

export default ProfileFeedback;
