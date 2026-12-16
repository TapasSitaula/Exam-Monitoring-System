import asyncHandler from "express-async-handler";
import jwt from "jsonwebtoken";
import { createHash, randomUUID, timingSafeEqual } from "crypto";
import User from "./../models/userModel.js";
import Result from "./../models/resultModel.js";
import generateToken from "../utils/generateToken.js";
import {
  normalizeEmail,
  normalizeIdentifier,
  normalizePhoneNumber,
} from "../utils/userIdentity.js";
import {
  faceDescriptorDistance,
  FACE_MATCH_THRESHOLD,
  normalizeFaceDescriptor,
} from "../utils/faceVerification.js";
import fs from "fs";
import path from "path";
import { profileUploadDirectory } from "../middleware/profileUpload.js";
import { validateManagedAccountInput } from "../utils/managedAccountValidation.js";
import University from "../models/universityModel.js";
import { hashUniversityCode, normalizeUniversityCode } from "../utils/universityCode.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import Notification from "../models/notificationModel.js";
import { canAccessStudentGroup, getAccessibleStudentGroupIds } from "../utils/groupAccess.js";
import recordUserActivity from "../utils/recordUserActivity.js";
import ProfileFeedback from "../models/profileFeedbackModel.js";

// Shared shape for a safe public user object (no password, no raw descriptor).
const publicUserFields = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phoneNumber: user.phoneNumber || "",
  studentId: user.studentId || "",
  teacherId: user.teacherId || "",
  profilePic: user.profilePic || "",
  facePhotoUrl: user.facePhotoUrl || "",
  hasFaceData: Array.isArray(user.faceDescriptor) && user.faceDescriptor.length > 0,
  universityId: user.universityId ? user.universityId.toString() : null,
  status: user.status || "active",
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  lastLogin: user.lastLogin || null,
});

const authUser = asyncHandler(async (req, res) => {
  const { email, identifier, password } = req.body;
  const rawIdentifier = typeof (identifier || email) === "string"
    ? (identifier || email).trim()
    : "";
  const normalizedIdentifier = normalizeIdentifier(rawIdentifier);
  if (rawIdentifier.toLowerCase().endsWith("@gmail.com") && !normalizedIdentifier) {
    res.status(400);
    throw new Error("Enter a valid Gmail address.");
  }
  let user = normalizedIdentifier
    ? await User.findOne({ [normalizedIdentifier.field]: normalizedIdentifier.value })
    : null;

  if (user && (await user.matchPassword(password))) {
    const adminPortal = req.path === "/auth/admin";
    if ((adminPortal && user.role !== "admin") || (!adminPortal && user.role === "admin")) {
      res.status(403);
      throw new Error(adminPortal
        ? "Use the administrator sign-in page for this account."
        : "Administrators must sign in through the admin portal.");
    }

    // Normalize older accounts into the current approval workflow.
    if (user.status === "unverified") {
      user.status = user.role === "student" ? "pending" : "active";
    }
    if (user.status === "pending" && user.role !== "student") {
      res.status(403);
      throw new Error("Your account is pending administrator approval.");
    }
    if (user.status === "blocked") {
      res.status(403);
      throw new Error("Your account has been blocked.");
    }
    if (
      user.role !== "admin" &&
      user.universityId &&
      !(await University.exists({ _id: user.universityId, isActive: true }))
    ) {
      res.status(403);
      throw new Error("Your university is inactive. Contact an administrator.");
    }

    user.lastLogin = new Date();
    await user.save();
    await recordUserActivity(user, "login", "User signed in.");

    generateToken(res, user._id);

    res.status(200).json({
      ...publicUserFields(user),
      message: "User Successfully login with role: " + user.role,
    });
  } else {
    res.status(401);
    throw new Error("Invalid User email or password ");
  }
});

const registerUser = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phoneNumber,
    countryCode,
    password,
    role,
    studentId,
    teacherId,
    universityCode,
  } = req.body;

  // Admin accounts can only be provisioned through the protected admin portal.
  if (role !== "student" && role !== "teacher") {
    res.status(400);
    throw new Error("Invalid role");
  }

  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 50) {
    res.status(400);
    throw new Error("Name must be between 2 and 50 characters.");
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    res.status(400);
    throw new Error("Password must be between 8 and 128 characters.");
  }

  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    res.status(400);
    throw new Error("Enter a valid email address.");
  }

  const faceDescriptor = normalizeFaceDescriptor(req.body.faceDescriptor);
  if (!faceDescriptor) {
    res.status(400);
    throw new Error("Complete face enrollment before creating your account.");
  }

  const rawPhoneValue = typeof phoneNumber === "string" ? phoneNumber.trim() : "";
  const normalizedCountryCode = typeof countryCode === "string" ? countryCode.trim() : "";
  const combinedPhoneValue =
    normalizedCountryCode && rawPhoneValue && !rawPhoneValue.startsWith("+")
      ? `${normalizedCountryCode}${rawPhoneValue.replace(/\D/g, "")}`
      : rawPhoneValue;
  const normalizedPhone = normalizePhoneNumber(combinedPhoneValue);
  if (!normalizedPhone) {
    res.status(400);
    throw new Error("Enter a valid phone number in international format, such as +14155552671.");
  }

  const userExist = await User.findOne({
    $or: [{ email: normalizedEmail }, { phoneNumber: normalizedPhone }],
  });

  if (userExist) {
    res.status(400);
    throw new Error("That email address or phone number is already in use.");
  }

  let university = null;
  if (typeof universityCode === "string" && universityCode.trim()) {
    const normalizedUniversityCode = normalizeUniversityCode(universityCode);
    if (!normalizedUniversityCode) {
      res.status(400);
      throw new Error("Enter a valid university code.");
    }
    university = await University.findOne({
      codeHash: hashUniversityCode(normalizedUniversityCode),
      isActive: true,
    });
    if (!university) {
      res.status(400);
      throw new Error("Invalid or inactive university code.");
    }
  }
  if (role === "teacher" && !university) {
    res.status(400);
    throw new Error("Enter the university signup code provided by your administrator.");
  }

  let normalizedStudentId = "";
  let normalizedTeacherId = "";
  if (role === "student") {
    normalizedStudentId = typeof studentId === "string" ? studentId.trim() : "";
    if (!normalizedStudentId) {
      res.status(400);
      throw new Error("Student ID is required for student registration.");
    }
    if (await User.exists({ role: "student", studentId: normalizedStudentId })) {
      res.status(400);
      throw new Error("That Student ID is already in use.");
    }
  } else {
    normalizedTeacherId = typeof teacherId === "string" ? teacherId.trim() : "";
    if (!normalizedTeacherId || normalizedTeacherId.length > 50) {
      res.status(400);
      throw new Error("Teacher ID is required and must be 50 characters or fewer.");
    }
    if (await User.exists({ role: "teacher", teacherId: normalizedTeacherId })) {
      res.status(400);
      throw new Error("That Teacher ID is already in use.");
    }
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    phoneNumber: normalizedPhone,
    password,
    role,
    studentId: normalizedStudentId,
    teacherId: normalizedTeacherId || undefined,
    universityId: university?._id || null,
    faceDescriptor,
    facePhotoUrl: typeof req.body.facePhotoUrl === "string" ? req.body.facePhotoUrl.trim() : "",
    status: "pending",
  });
  await recordUserActivity(
    user,
    "account_registered",
    `${role === "teacher" ? "Teacher" : "Student"} account registered.`,
    { universityId: university?._id || null },
  );

  res.status(201).json({
    ...publicUserFields(user),
    message: role === "teacher"
      ? "Registration submitted. An administrator will approve your account and assign it to a teacher group."
      : "Registration submitted. Join a student group and wait for teacher approval.",
  });
});

const verifyFaceForPasswordReset = asyncHandler(async (req, res) => {
  const faceDescriptor = normalizeFaceDescriptor(req.body?.faceDescriptor);
  if (!faceDescriptor) {
    res.status(400);
    throw new Error("Capture your enrolled face to continue.");
  }

  const enrolledUsers = await User.find({ faceDescriptor: { $exists: true } })
    .select("_id faceDescriptor")
    .lean();
  const matchingUsers = enrolledUsers.filter(
    (candidate) =>
      Array.isArray(candidate.faceDescriptor) &&
      candidate.faceDescriptor.length === 128 &&
      faceDescriptorDistance(faceDescriptor, candidate.faceDescriptor) <= FACE_MATCH_THRESHOLD
  );

  if (matchingUsers.length !== 1) {
    res.status(401);
    throw new Error("We could not uniquely verify this face against an account. Try again or contact support.");
  }

  const user = await User.findById(matchingUsers[0]._id).select("+passwordResetTokenHash");

  const resetToken = jwt.sign(
    { userId: user._id.toString(), purpose: "password-reset" },
    process.env.JWT_SECRET,
    { expiresIn: "5m", jwtid: randomUUID() }
  );
  user.passwordResetTokenHash = createHash("sha256").update(resetToken).digest("hex");
  await user.save();

  res.status(200).json({
    resetToken,
    message: "Face verified. Set your new password within five minutes.",
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { resetToken, password } = req.body || {};
  if (typeof resetToken !== "string" || typeof password !== "string") {
    res.status(400);
    throw new Error("Face verification and a new password are required.");
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400);
    throw new Error("Password must be between 8 and 128 characters.");
  }

  let decoded;
  try {
    decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
  } catch {
    res.status(400);
    throw new Error("Face verification has expired. Verify your face again.");
  }
  if (!["password-reset", "admin-password-reset"].includes(decoded.purpose) || !decoded.userId) {
    res.status(400);
    throw new Error("Invalid password reset authorization.");
  }

  const user = await User.findById(decoded.userId).select("+passwordResetTokenHash");
  const suppliedHash = createHash("sha256").update(resetToken).digest();
  const storedHash = user?.passwordResetTokenHash
    ? Buffer.from(user.passwordResetTokenHash, "hex")
    : Buffer.alloc(0);
  if (!user || storedHash.length !== suppliedHash.length || !timingSafeEqual(storedHash, suppliedHash)) {
    res.status(400);
    throw new Error("Invalid or already used password reset authorization.");
  }

  user.password = password;
  user.passwordResetTokenHash = undefined;
  await user.save();
  res.status(200).json({ message: "Password reset successfully. Sign in with your new password." });
});

const logoutUser = asyncHandler(async (req, res) => {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie("jwt", "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "None" : "Lax",
    expires: new Date(0),
  });
  res.status(200).json({ message: " User logout User" });
});

// @desc    Get logged-in user's profile
// @route   GET /api/users/profile
// @access  Private
const getUserProfile = asyncHandler(async (req, res) => {
  // req.user is populated by the protect middleware (password excluded).
  const user = req.user;

  // Derive exam stats from the results collection for this user only.
  const [totalExamsAttempted, examsCompleted, ratingSummary] = await Promise.all([
    Result.countDocuments({ userId: user._id }),
    Result.countDocuments({ userId: user._id, showToStudent: true }),
    ProfileFeedback.aggregate([
      { $match: { targetId: user._id } },
      {
        $group: {
          _id: "$targetId",
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  res.status(200).json({
    ...publicUserFields(user),
    // The raw descriptor is only returned to the owner (this route is
    // protected by the JWT) so the browser can verify the live face.
    faceDescriptor: Array.isArray(user.faceDescriptor) ? user.faceDescriptor : [],
    stats: {
      totalExamsAttempted,
      examsCompleted,
    },
    averageRating: ratingSummary[0]?.averageRating || 0,
    reviewCount: ratingSummary[0]?.reviewCount || 0,
  });
});

// @desc    Update the logged-in user's profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req, res) => {
  // Always load the user from the JWT so a user can never update another
  // user's record, even if a different _id is sent in the body.
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error("User Not Found");
  }

  // --- Name update (only editable field for the account page) ---
  if (req.body.name !== undefined) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";

    if (name.length < 3 || name.length > 50) {
      res.status(400);
      throw new Error("Name must be between 3 and 50 characters");
    }

    user.name = name;
  }

  if (req.body.profilePic !== undefined) {
    if (typeof req.body.profilePic !== "string") {
      res.status(400);
      throw new Error("Profile picture URL must be a string.");
    }

    const profilePic = req.body.profilePic.trim();
    if (profilePic.length > 2048) {
      res.status(400);
      throw new Error("Profile picture URL is too long.");
    }

    if (profilePic) {
      let profileUrl;
      try {
        profileUrl = new URL(profilePic);
      } catch {
        res.status(400);
        throw new Error("Profile picture URL is invalid.");
      }
      if (profileUrl.protocol !== "https:") {
        res.status(400);
        throw new Error("Profile picture URL must use HTTPS.");
      }
    }

    user.profilePic = profilePic;
  }

  // --- Password change (only when explicitly requested) ---
  if (req.body.password) {
    if (!req.body.currentPassword) {
      res.status(400);
      throw new Error("Current password is required");
    }

    const isMatch = await user.matchPassword(req.body.currentPassword);
    if (!isMatch) {
      res.status(400);
      throw new Error("Current password is incorrect");
    }

    const submittedFaceDescriptor = normalizeFaceDescriptor(req.body.faceDescriptor);
    if (
      !submittedFaceDescriptor ||
      !Array.isArray(user.faceDescriptor) ||
      user.faceDescriptor.length !== 128 ||
      faceDescriptorDistance(submittedFaceDescriptor, user.faceDescriptor) > FACE_MATCH_THRESHOLD
    ) {
      res.status(403);
      throw new Error("Face verification failed. Capture the face enrolled on your account.");
    }

    if (String(req.body.password).length < 8) {
      res.status(400);
      throw new Error("New password must be at least 8 characters");
    }

    user.password = req.body.password;
  }

  // Email, role, studentId, and status are intentionally read-only.

  const updatedUser = await user.save();
  res.status(200).json(publicUserFields(updatedUser));
});

const uploadProfilePicture = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("Choose a profile picture to upload.");
  }

  const image = await fs.promises.readFile(req.file.path);
  const validSignature =
    (req.file.mimetype === "image/jpeg" && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) ||
    (req.file.mimetype === "image/png" && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (req.file.mimetype === "image/webp" && image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP");

  if (!validSignature) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    res.status(400);
    throw new Error("The selected file is not a valid PNG, JPEG, or WebP image.");
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    res.status(404);
    throw new Error("User Not Found");
  }

  const forwardedProtocol = req.get("x-forwarded-proto");
  const protocol = (forwardedProtocol || req.protocol).split(",")[0].trim();
  const host = (req.get("x-forwarded-host") || req.get("host") || "localhost").split(",")[0].trim();
  const oldProfilePic = user.profilePic;
  user.profilePic = `${protocol}://${host}/uploads/profiles/${req.file.filename}`;
  await user.save();

  if (oldProfilePic) {
    try {
      const oldUrl = new URL(oldProfilePic);
      if (oldUrl.host === host && oldUrl.pathname.startsWith("/uploads/profiles/")) {
        const oldPath = path.join(profileUploadDirectory, path.basename(oldUrl.pathname));
        if (oldPath !== req.file.path) await fs.promises.unlink(oldPath).catch(() => {});
      }
    } catch {
      // Ignore non-local or legacy profile URLs.
    }
  }

  res.status(200).json(publicUserFields(user));
});

// @desc    List students awaiting teacher approval
// @route   GET /api/users/students/pending
// @access  Private (Teacher)
const getPendingStudents = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const memberships = groupIds?.length
    ? await StudentGroupMembership.find({ studentGroupId: { $in: groupIds }, status: "pending" })
        .populate("studentId")
        .sort({ createdAt: 1 })
    : [];
  const students = new Map();
  for (const membership of memberships) {
    if (membership.studentId) {
      students.set(membership.studentId._id.toString(), publicUserFields(membership.studentId));
    }
  }
  res.status(200).json([...students.values()]);
});

// @desc    Approve a pending student account
// @route   PUT /api/users/students/:id/approve
// @access  Private (Teacher)
const approveStudent = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const membership = groupIds?.length
    ? await StudentGroupMembership.findOne({
        studentId: req.params.id,
        studentGroupId: { $in: groupIds },
        status: "pending",
      }).populate("studentGroupId")
    : null;
  if (!membership) {
    res.status(404);
    throw new Error("User Not Found");
  }
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User Not Found");
  }
  if (
    user.activeStudentGroupId &&
    user.activeStudentGroupId.toString() !== membership.studentGroupId._id.toString()
  ) {
    res.status(409);
    throw new Error("This student already belongs to another section.");
  }
  user.activeStudentGroupId ||= membership.studentGroupId._id;
  if (user.status === "pending") user.status = "active";
  await user.save();
  membership.status = "approved";
  membership.approvedBy = req.user._id;
  membership.approvedAt = new Date();
  await membership.save();
  await Notification.create({
    userId: req.params.id,
    type: "student_group_approved",
    title: "You were approved to join a section",
    message: `Your request to join ${membership.studentGroupId.name} was approved.`,
    href: "/student-groups",
    data: { studentGroupId: membership.studentGroupId._id.toString() },
  });
  res.status(200).json({ ...publicUserFields(user), message: "Student approved." });
});

// @desc    Block a student account
// @route   PUT /api/users/students/:id/block
// @access  Private (Teacher)
const blockStudent = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const membership = groupIds?.length
    ? await StudentGroupMembership.findOne({
        studentId: req.params.id,
        studentGroupId: { $in: groupIds },
        status: "pending",
      })
    : null;
  if (!membership) {
    res.status(404);
    throw new Error("User Not Found");
  }
  membership.status = "blocked";
  await membership.save();
  await User.updateOne(
    { _id: req.params.id, activeStudentGroupId: membership.studentGroupId },
    { $set: { activeStudentGroupId: null } },
  );
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User Not Found");
  }
  res.status(200).json({ ...publicUserFields(user), message: "Student request blocked for this section." });
});

const managedAccountFields = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phoneNumber: user.phoneNumber || "",
  studentId: user.studentId || "",
  role: user.role,
  status: user.status || "active",
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  lastLogin: user.lastLogin || null,
  hasFaceData: Array.isArray(user.faceDescriptor) && user.faceDescriptor.length > 0,
});

// @desc    List user accounts without credentials or biometric data
// @route   GET /api/users/accounts
// @access  Private (Teacher)
const getManagedAccounts = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const studentIds = groupIds?.length
    ? await StudentGroupMembership.distinct("studentId", { studentGroupId: { $in: groupIds } })
    : [];
  const users = studentIds.length === 0 ? [] : await User.find({
    role: "student",
    _id: { $in: studentIds },
    universityId: req.user.universityId || null,
  })
    .select("_id name email phoneNumber studentId role status createdAt updatedAt lastLogin faceDescriptor")
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json(users.map(managedAccountFields));
});

// @desc    Create a student account
// @route   POST /api/users/accounts
// @access  Private (Teacher)
const createManagedAccount = asyncHandler(async (req, res) => {
  if (!req.user.universityId) {
    res.status(403);
    throw new Error("Ask an administrator to assign your account to a university before creating student accounts.");
  }
  const { studentGroupId, ...accountInput } = req.body || {};
  const studentGroup = await StudentGroup.findById(studentGroupId);
  if (!studentGroup || !(await canAccessStudentGroup(req.user, studentGroup))) {
    res.status(400);
    throw new Error("Choose one of your assigned student sections.");
  }
  const { error, value } = validateManagedAccountInput(accountInput);
  if (error) {
    res.status(400);
    throw new Error(error);
  }

  const duplicate = await User.findOne({
    $or: [
      { email: value.email },
      ...(value.phoneNumber ? [{ phoneNumber: value.phoneNumber }] : []),
      { role: "student", studentId: value.studentId },
    ],
  });
  if (duplicate) {
    res.status(409);
    throw new Error("Email, phone number, or Student ID is already in use.");
  }

  const user = await User.create({
    ...value,
    role: "student",
    universityId: req.user.universityId,
    status: "pending",
  });
  await StudentGroupMembership.create({
    studentId: user._id,
    studentGroupId: studentGroup._id,
    status: "pending",
  });
  res.status(201).json(managedAccountFields(user));
});

// @desc    Update a student account
// @route   PUT /api/users/accounts/:id
// @access  Private (Teacher)
const updateManagedAccount = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const belongsToAssignedGroup = groupIds?.length && await StudentGroupMembership.exists({
    studentId: req.params.id,
    studentGroupId: { $in: groupIds },
  });
  if (!belongsToAssignedGroup) {
    res.status(404);
    throw new Error("User Not Found");
  }
  res.status(403);
  throw new Error("Teachers cannot edit shared user accounts. Ask an administrator to update account details.");
});

// @desc    Delete a student account
// @route   DELETE /api/users/accounts/:id
// @access  Private (Teacher)
const deleteManagedAccount = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const belongsToAssignedGroup = groupIds?.length && await StudentGroupMembership.exists({
    studentId: req.params.id,
    studentGroupId: { $in: groupIds },
  });
  if (!belongsToAssignedGroup) {
    res.status(404);
    throw new Error("User Not Found");
  }
  res.status(403);
  throw new Error("Only an administrator can delete a shared user account.");
});

export {
  authUser,
  registerUser,
  verifyFaceForPasswordReset,
  resetPassword,
  logoutUser,
  getUserProfile,
  updateUserProfile,
  uploadProfilePicture,
  getPendingStudents,
  approveStudent,
  blockStudent,
  getManagedAccounts,
  createManagedAccount,
  updateManagedAccount,
  deleteManagedAccount,
};
