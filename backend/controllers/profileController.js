import asyncHandler from "express-async-handler";
import User from "../models/userModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";
import ProfileFeedback from "../models/profileFeedbackModel.js";
import University from "../models/universityModel.js";
import { getAccessibleStudentGroupIds } from "../utils/groupAccess.js";

const getPeerIds = async (user) => {
  if (user.role !== "teacher" && user.role !== "student") return [];
  const groupIds = await getAccessibleStudentGroupIds(user);
  if (!groupIds?.length) return [];

  if (user.role === "teacher") {
    const memberships = await StudentGroupMembership.find({
      studentGroupId: { $in: groupIds },
      status: "approved",
    }).select("studentId");
    return [...new Set(memberships.map(({ studentId }) => studentId.toString()))];
  }

  const groups = await StudentGroup.find({ _id: { $in: groupIds }, isActive: true })
    .select("teacherGroupId")
    .lean();
  const teacherGroupIds = groups.map(({ teacherGroupId }) => teacherGroupId);
  const memberships = await TeacherGroupMembership.find({
    teacherGroupId: { $in: teacherGroupIds },
    status: "active",
  }).select("teacherId");
  return [...new Set(memberships.map(({ teacherId }) => teacherId.toString()))];
};

const assertProfilePeer = async (user, targetId) => {
  if (!targetId || targetId.toString() === user._id.toString()) return false;
  const peerIds = await getPeerIds(user);
  return peerIds.includes(targetId.toString());
};

const publicProfileFields = async (user) => {
  const university = user.universityId
    ? await University.findById(user.universityId).select("name").lean()
    : null;
  return {
    _id: user._id,
    name: user.name,
    role: user.role,
    profilePic: user.profilePic || "",
    universityName: university?.name || "Unassigned",
  };
};

const getProfilePeers = asyncHandler(async (req, res) => {
  const peerIds = await getPeerIds(req.user);
  const role = req.user.role === "teacher" ? "student" : "teacher";
  const peers = peerIds.length
    ? await User.find({ _id: { $in: peerIds }, role, status: "active" })
        .select("_id name role profilePic universityId")
        .sort({ name: 1 })
        .lean()
    : [];
  const profiles = await Promise.all(peers.map(publicProfileFields));
  const ratings = await ProfileFeedback.aggregate([
    { $match: { targetId: { $in: peers.map(({ _id }) => _id) } } },
    { $group: { _id: "$targetId", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]);
  const ratingsByUser = new Map(ratings.map((item) => [item._id.toString(), item]));
  res.status(200).json(
    profiles.map((profile) => ({
      ...profile,
      averageRating: ratingsByUser.get(profile._id.toString())?.averageRating || 0,
      reviewCount: ratingsByUser.get(profile._id.toString())?.reviewCount || 0,
    })),
  );
});

const getPeerProfile = asyncHandler(async (req, res) => {
  if (!(await assertProfilePeer(req.user, req.params.userId))) {
    res.status(404);
    throw new Error("Profile not found among your approved section peers.");
  }
  const user = await User.findOne({
    _id: req.params.userId,
    role: { $in: ["student", "teacher"] },
    status: "active",
  }).select("_id name role profilePic universityId");
  if (!user) {
    res.status(404);
    throw new Error("Profile not found.");
  }
  const [profile, feedback] = await Promise.all([
    publicProfileFields(user),
    ProfileFeedback.find({ targetId: user._id })
      .populate("reviewerId", "name role")
      .sort({ updatedAt: -1 })
      .lean(),
  ]);
  const averageRating = feedback.length
    ? feedback.reduce((sum, item) => sum + item.rating, 0) / feedback.length
    : 0;
  res.status(200).json({
    ...profile,
    averageRating,
    reviewCount: feedback.length,
    feedback: feedback.map((item) => ({
      _id: item._id,
      reviewerName: item.reviewerId?.name || "Former user",
      reviewerRole: item.reviewerId?.role || "",
      rating: item.rating,
      feedback: item.feedback,
      updatedAt: item.updatedAt,
      isOwnReview: item.reviewerId?._id?.toString() === req.user._id.toString(),
    })),
  });
});

const submitProfileFeedback = asyncHandler(async (req, res) => {
  if (!(await assertProfilePeer(req.user, req.params.userId))) {
    res.status(404);
    throw new Error("Profile not found among your approved section peers.");
  }
  const rating = Number(req.body?.rating);
  const feedback = typeof req.body?.feedback === "string" ? req.body.feedback.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400);
    throw new Error("Choose a rating from 1 to 5 stars.");
  }
  if (feedback.length > 1000) {
    res.status(400);
    throw new Error("Feedback must be 1000 characters or fewer.");
  }

  const entry = await ProfileFeedback.findOneAndUpdate(
    { reviewerId: req.user._id, targetId: req.params.userId },
    { $set: { rating, feedback } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.status(200).json({ _id: entry._id, rating: entry.rating, feedback: entry.feedback, updatedAt: entry.updatedAt });
});

const getAdminFeedbackProfiles = asyncHandler(async (req, res) => {
  const users = await User.find({ role: { $in: ["student", "teacher"] } })
    .select("_id name role profilePic universityId status")
    .sort({ name: 1 })
    .lean();
  const [ratings, adminReviews] = await Promise.all([
    ProfileFeedback.aggregate([
    { $match: { targetId: { $in: users.map(({ _id }) => _id) } } },
    {
      $group: {
        _id: "$targetId",
        averageRating: { $avg: "$rating" },
        reviewCount: { $sum: 1 },
      },
    },
    ]),
    ProfileFeedback.find({
      reviewerId: req.user._id,
      targetId: { $in: users.map(({ _id }) => _id) },
    }).select("targetId rating feedback").lean(),
  ]);
  const ratingsByUser = new Map(ratings.map((item) => [item._id.toString(), item]));
  const adminReviewsByUser = new Map(
    adminReviews.map((item) => [item.targetId.toString(), item]),
  );
  const profiles = await Promise.all(users.map(publicProfileFields));
  res.status(200).json(
    profiles.map((profile) => {
      const summary = ratingsByUser.get(profile._id.toString());
      const adminReview = adminReviewsByUser.get(profile._id.toString());
      return {
        ...profile,
        averageRating: summary?.averageRating || 0,
        reviewCount: summary?.reviewCount || 0,
        adminRating: adminReview?.rating || 0,
        adminFeedback: adminReview?.feedback || "",
      };
    }),
  );
});

const submitAdminFeedback = asyncHandler(async (req, res) => {
  const target = await User.findOne({
    _id: req.params.userId,
    role: { $in: ["student", "teacher"] },
  }).select("_id");
  if (!target) {
    res.status(404);
    throw new Error("Student or teacher profile not found.");
  }
  const rating = Number(req.body?.rating);
  const feedback = typeof req.body?.feedback === "string" ? req.body.feedback.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400);
    throw new Error("Choose a rating from 1 to 5 stars.");
  }
  if (feedback.length > 1000) {
    res.status(400);
    throw new Error("Feedback must be 1000 characters or fewer.");
  }
  const entry = await ProfileFeedback.findOneAndUpdate(
    { reviewerId: req.user._id, targetId: target._id },
    { $set: { rating, feedback } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.status(200).json({
    _id: entry._id,
    rating: entry.rating,
    feedback: entry.feedback,
    updatedAt: entry.updatedAt,
  });
});

export {
  getProfilePeers,
  getPeerProfile,
  submitProfileFeedback,
  getAdminFeedbackProfiles,
  submitAdminFeedback,
};
