import asyncHandler from "express-async-handler";
import { createHash, randomUUID, timingSafeEqual } from "crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/userModel.js";
import University from "../models/universityModel.js";
import Exam from "../models/examModel.js";
import Result from "../models/resultModel.js";
import CheatingLog from "../models/cheatingLogModel.js";
import EvidenceFile from "../models/evidenceFileModel.js";
import CodingQuestion from "../models/codingQuestionModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import { normalizeEmail, normalizePhoneNumber } from "../utils/userIdentity.js";
import { normalizeFaceDescriptor } from "../utils/faceVerification.js";
import { hashUniversityCode, normalizeUniversityCode } from "../utils/universityCode.js";
import Notification from "../models/notificationModel.js";
import UserActivity from "../models/userActivityModel.js";
import ExamProgress from "../models/examProgressModel.js";

const publicAdminUser = (user) => {
  const university = user.universityId;
  const universityId = university?._id || university || null;
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber || "",
    studentId: user.studentId || "",
    teacherId: user.teacherId || "",
    role: user.role,
    status: user.status || "active",
    universityId: universityId ? universityId.toString() : null,
    universityName: university?.name || "Unassigned",
    universityActive: university?.isActive ?? false,
    hasFaceData: Array.isArray(user.faceDescriptor) && user.faceDescriptor.length > 0,
    hasFaceReviewPhoto: Boolean(user.faceReviewPhoto),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLogin: user.lastLogin || null,
  };
};

const validateName = (name) =>
  typeof name === "string" && name.trim().length >= 2 && name.trim().length <= 50;

const normalizeFaceReviewPhoto = (value) => {
  if (typeof value !== "string" || value.length > 400_000) return null;
  const match = value.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return null;
  const image = Buffer.from(match[1], "base64");
  if (image.length < 4 || image.length > 280_000 || image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) {
    return null;
  }
  return value;
};

const validateAdminBootstrap = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Admin details are required." };
  }
  const allowedFields = new Set([
    "name",
    "email",
    "password",
    "bootstrapKey",
    "faceDescriptor",
    "faceEnrollmentConsent",
    "faceReviewPhoto",
  ]);
  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    return { error: "One or more admin fields are not allowed." };
  }
  if (!validateName(input.name)) return { error: "Name must be between 2 and 50 characters." };
  const email = normalizeEmail(input.email);
  if (!email) return { error: "Enter a valid email address." };
  if (typeof input.password !== "string" || input.password.length < 12 || input.password.length > 128) {
    return { error: "Admin password must be between 12 and 128 characters." };
  }
  if (typeof input.bootstrapKey !== "string" || !input.bootstrapKey) {
    return { error: "The protected admin setup key is required." };
  }
  const faceDescriptor = normalizeFaceDescriptor(input.faceDescriptor);
  if (
    input.faceEnrollmentConsent !== true ||
    !faceDescriptor ||
    !normalizeFaceReviewPhoto(input.faceReviewPhoto)
  ) {
    return { error: "Complete face enrollment and selfie capture with consent before admin setup." };
  }
  return {
    value: {
      name: input.name.trim(),
      email,
      password: input.password,
      faceDescriptor,
    },
  };
};

const registerFirstAdmin = asyncHandler(async (req, res) => {
  if (!process.env.ADMIN_BOOTSTRAP_KEY) {
    res.status(503);
    throw new Error("Admin setup is disabled. Configure ADMIN_BOOTSTRAP_KEY in backend/.env.");
  }

  const validation = validateAdminBootstrap(req.body);
  if (validation.error) {
    res.status(400);
    throw new Error(validation.error);
  }
  const supplied = Buffer.from(req.body.bootstrapKey);
  const configured = Buffer.from(process.env.ADMIN_BOOTSTRAP_KEY);
  if (supplied.length !== configured.length || !timingSafeEqual(supplied, configured)) {
    res.status(403);
    throw new Error("Invalid admin setup key.");
  }
  if (await User.exists({ role: "admin" })) {
    res.status(409);
    throw new Error("Initial admin setup has already been completed.");
  }
  if (await User.exists({ email: validation.value.email })) {
    res.status(409);
    throw new Error("That email address is already in use.");
  }

  let admin;
  try {
    admin = await User.create({
      ...validation.value,
      role: "admin",
      status: "active",
      bootstrapAdmin: true,
    });
  } catch (error) {
    if (error?.code === 11000) {
      res.status(409);
      throw new Error("Initial admin setup has already been completed or the email is already in use.");
    }
    throw error;
  }
  res.status(201).json({
    _id: admin._id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
    message: "Initial admin created. Sign in through the admin portal.",
  });
});

const getAdminUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) {
    if (!["student", "teacher", "admin"].includes(req.query.role)) {
      res.status(400);
      throw new Error("Invalid role filter.");
    }
    filter.role = req.query.role;
  } else {
    filter.role = { $in: ["student", "teacher", "admin"] };
  }
  if (req.query.universityId === "unassigned") {
    filter.universityId = null;
  } else if (req.query.universityId) {
    if (!mongoose.isValidObjectId(req.query.universityId)) {
      res.status(400);
      throw new Error("Invalid university ID.");
    }
    filter.universityId = req.query.universityId;
  }

  const users = await User.find(filter)
    .select("_id name email phoneNumber studentId teacherId role status universityId faceDescriptor createdAt updatedAt lastLogin +faceReviewPhoto")
    .populate("universityId", "name isActive")
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json(users.map(publicAdminUser));
});

const validateManagedUser = (input, { partial = false } = {}) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Account details are required." };
  }
  const allowed = new Set([
    "name",
    "email",
    "phoneNumber",
    "studentId",
    "teacherId",
    "password",
    "role",
    "status",
    "universityId",
    "faceDescriptor",
    "faceEnrollmentConsent",
  ]);
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    return { error: "One or more account fields cannot be changed here." };
  }

  const value = {};
  if (!partial) {
    for (const field of ["name", "email", "password", "role", "universityId", "faceDescriptor", "faceEnrollmentConsent"]) {
      if (input[field] === undefined) return { error: `${field} is required.` };
    }
    if (input.role !== "student" && input.role !== "teacher") {
      return { error: "Only student and teacher accounts can be created here." };
    }
    if (input.faceEnrollmentConsent !== true || !normalizeFaceDescriptor(input.faceDescriptor)) {
      return { error: "Student or teacher face enrollment and consent are required." };
    }
    value.faceDescriptor = input.faceDescriptor;
  }

  if (input.name !== undefined) {
    if (!validateName(input.name)) return { error: "Name must be between 2 and 50 characters." };
    value.name = input.name.trim();
  }
  if (input.email !== undefined) {
    const email = normalizeEmail(input.email);
    if (!email) return { error: "Enter a valid email address." };
    value.email = email;
  }
  if (input.phoneNumber !== undefined) {
    if (input.phoneNumber === "" || input.phoneNumber === null) {
      value.phoneNumber = undefined;
    } else {
      const phoneNumber = normalizePhoneNumber(input.phoneNumber);
      if (!phoneNumber) return { error: "Enter a valid phone number in international format." };
      value.phoneNumber = phoneNumber;
    }
  }
  if (input.studentId !== undefined) {
    if (typeof input.studentId !== "string" || input.studentId.trim().length > 50) {
      return { error: "Student ID must be 50 characters or fewer." };
    }
    value.studentId = input.studentId.trim();
  }
  if (input.teacherId !== undefined) {
    if (typeof input.teacherId !== "string" || input.teacherId.trim().length > 50) {
      return { error: "Teacher ID must be 50 characters or fewer." };
    }
    value.teacherId = input.teacherId.trim();
  }
  if (input.password !== undefined) {
    if (typeof input.password !== "string" || input.password.length < 8 || input.password.length > 128) {
      return { error: "Password must be between 8 and 128 characters." };
    }
    value.password = input.password;
  }
  if (input.role !== undefined) {
    if (input.role !== "student" && input.role !== "teacher") {
      return { error: "Only student and teacher accounts can be managed here." };
    }
    value.role = input.role;
  }
  if (input.status !== undefined) {
    if (!["pending", "active", "blocked"].includes(input.status)) {
      return { error: "Status must be pending, active, or blocked." };
    }
    value.status = input.status;
  }
  if (input.universityId !== undefined) {
    if (input.universityId === null || input.universityId === "") {
      value.universityId = null;
    } else if (!mongoose.isValidObjectId(input.universityId)) {
      return { error: "Choose a valid university." };
    } else {
      value.universityId = input.universityId;
    }
  }
  if (!partial && value.role === "student" && (!value.studentId || !value.studentId.trim())) {
    return { error: "Student ID is required for student accounts." };
  }
  if (!partial && value.role === "teacher" && (!value.teacherId || !value.teacherId.trim())) {
    return { error: "Teacher ID is required for teacher accounts." };
  }
  if (partial && Object.keys(value).length === 0) {
    return { error: "Provide at least one account field to update." };
  }
  delete value.faceEnrollmentConsent;
  return { value };
};

const findUniversity = async (universityId) => {
  if (!universityId || !mongoose.isValidObjectId(universityId)) return null;
  return University.findOne({ _id: universityId, isActive: true });
};

const ensureUniqueUserFields = async (value, excludeId) => {
  const checks = [];
  if (value.email) checks.push({ email: value.email });
  if (value.phoneNumber) checks.push({ phoneNumber: value.phoneNumber });
  if (value.studentId) checks.push({ role: "student", studentId: value.studentId });
  if (value.teacherId) checks.push({ role: "teacher", teacherId: value.teacherId });
  const filter = checks.length ? { $or: checks } : null;
  if (filter && excludeId) filter._id = { $ne: excludeId };
  return filter ? User.exists(filter) : null;
};

const createAdminUser = asyncHandler(async (req, res) => {
  const { error, value } = validateManagedUser(req.body);
  if (error) {
    res.status(400);
    throw new Error(error);
  }
  const university = await findUniversity(value.universityId);
  if (!university) {
    res.status(400);
    throw new Error("Choose an active university.");
  }
  if (await ensureUniqueUserFields(value)) {
    res.status(409);
    throw new Error("Email, phone number, Student ID, or Teacher ID is already in use.");
  }

  const account = { ...value };
  if (account.role === "student") delete account.teacherId;
  if (account.role === "teacher") delete account.studentId;
  const user = await User.create({
    ...account,
    universityId: university._id,
    status: value.role === "student" ? "pending" : "active",
  });
  await user.populate("universityId", "name isActive");
  res.status(201).json(publicAdminUser(user));
});

const updateAdminUser = asyncHandler(async (req, res) => {
  const { error, value } = validateManagedUser(req.body, { partial: true });
  if (error) {
    res.status(400);
    throw new Error(error);
  }
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found.");
  }
  if (user.role === "admin") {
    res.status(403);
    throw new Error("Admin accounts must be managed through the admin section.");
  }
  const previousRole = user.role;
  if (await ensureUniqueUserFields(value, user._id)) {
    res.status(409);
    throw new Error("Email, phone number, Student ID, or Teacher ID is already in use.");
  }
  const resultingRole = value.role || user.role;
  const resultingStudentId = value.studentId !== undefined ? value.studentId : user.studentId;
  const resultingTeacherId = value.teacherId !== undefined ? value.teacherId : user.teacherId;
  if (resultingRole === "student" && !resultingStudentId.trim()) {
    res.status(400);
    throw new Error("Student ID is required for student accounts.");
  }
  if (resultingRole === "teacher" && !resultingTeacherId?.trim()) {
    res.status(400);
    throw new Error("Teacher ID is required for teacher accounts.");
  }

  const oldUniversityId = user.universityId?.toString() || "";
  let newUniversityId = oldUniversityId;
  if (value.universityId !== undefined) {
    if (value.universityId) {
      const university = await findUniversity(value.universityId);
      if (!university) {
        res.status(400);
        throw new Error("Choose an active university.");
      }
      newUniversityId = university._id.toString();
    } else {
      newUniversityId = "";
    }
  }

  Object.assign(user, value);
  if (user.role === "teacher") {
    user.studentId = "";
  } else {
    user.teacherId = undefined;
  }
  await user.save();

  if (oldUniversityId !== newUniversityId) {
    const universityId = newUniversityId || null;
    const updates = [
      Result.updateMany({ userId: user._id }, { $set: { universityId } }),
      CheatingLog.updateMany({ studentId: user._id }, { $set: { universityId } }),
      EvidenceFile.updateMany({ studentId: user._id }, { $set: { universityId } }),
    ];
    if (previousRole === "teacher") {
      const codingExamIds = await CodingQuestion.distinct("examId", { teacher: user._id });
      const teacherExamIds = await Exam.distinct("examId", {
        $or: [
          { createdBy: user._id },
          { examId: { $in: codingExamIds } },
        ],
      });
      if (teacherExamIds.length > 0) {
        const examFilter = { examId: { $in: teacherExamIds } };
        updates.push(
          Exam.updateMany(examFilter, { $set: { universityId } }),
          Result.updateMany(examFilter, { $set: { universityId } }),
          CheatingLog.updateMany(examFilter, { $set: { universityId } }),
          EvidenceFile.updateMany(examFilter, { $set: { universityId } }),
          CodingQuestion.updateMany(examFilter, { $set: { universityId } }),
        );
      }
    }
    await Promise.all(updates);
  }

  await user.populate("universityId", "name isActive");
  res.status(200).json(publicAdminUser(user));
});

const deleteAdminUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found.");
  }
  if (user.role === "admin") {
    res.status(403);
    throw new Error("Admin accounts cannot be deleted from user management.");
  }
  await user.deleteOne();
  res.status(200).json({ message: "User account deleted. Historical exam records are retained." });
});

const getUniversities = asyncHandler(async (req, res) => {
  const universities = await University.find({})
    .select("_id name codeHint isActive createdAt")
    .sort({ name: 1 })
    .lean();
  const items = await Promise.all(
    universities.map(async (university) => ({
      ...university,
      userCount: await User.countDocuments({ universityId: university._id }),
    }))
  );
  res.status(200).json(items);
});

const getUnassignedLegacyExams = asyncHandler(async (req, res) => {
  const exams = await Exam.find({ universityId: null })
    .select("_id examId examName examType createdAt createdBy")
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json(exams);
});

const assignLegacyExam = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.body?.universityId)) {
    res.status(400);
    throw new Error("Choose a valid university.");
  }
  const university = await findUniversity(req.body.universityId);
  if (!university) {
    res.status(400);
    throw new Error("Choose an active university.");
  }
  const studentGroupIds = Array.isArray(req.body?.studentGroupIds)
    ? [...new Set(req.body.studentGroupIds.filter((id) => mongoose.isValidObjectId(id)))]
    : [];
  if (studentGroupIds.length === 0) {
    res.status(400);
    throw new Error("Assign the legacy exam to at least one active student section.");
  }
  const studentGroups = await StudentGroup.find({
    _id: { $in: studentGroupIds },
    universityId: university._id,
    isActive: true,
  });
  if (studentGroups.length !== studentGroupIds.length) {
    res.status(400);
    throw new Error("Choose active student sections in the selected university.");
  }

  const existingExam = await Exam.findById(req.params.id);
  if (!existingExam) {
    res.status(404);
    throw new Error("Exam not found.");
  }
  if (
    existingExam.universityId &&
    existingExam.universityId.toString() !== university._id.toString()
  ) {
    res.status(409);
    throw new Error("This exam is already assigned to another university.");
  }
  if (!existingExam.universityId) {
    const assignedExam = await Exam.findOneAndUpdate(
      { _id: existingExam._id, universityId: null },
      { $set: { universityId: university._id, studentGroupIds } },
      { returnDocument: "after" },
    );
    if (!assignedExam) {
      const currentExam = await Exam.findById(existingExam._id);
      if (currentExam?.universityId?.toString() !== university._id.toString()) {
        res.status(409);
        throw new Error("This exam was assigned to another university.");
      }
      currentExam.studentGroupIds = studentGroupIds;
      await currentExam.save();
    }
  } else {
    existingExam.studentGroupIds = studentGroupIds;
    await existingExam.save();
  }

  const activityFilter = { examId: existingExam.examId };
  await Promise.all([
    Result.updateMany(activityFilter, { $set: { universityId: university._id } }),
    CheatingLog.updateMany(activityFilter, { $set: { universityId: university._id } }),
    EvidenceFile.updateMany(activityFilter, { $set: { universityId: university._id } }),
    CodingQuestion.updateMany(activityFilter, { $set: { universityId: university._id } }),
  ]);
  res.status(200).json({
    _id: existingExam._id,
    examId: existingExam.examId,
    examName: existingExam.examName,
    universityId: university._id,
    universityName: university.name,
    studentGroupIds,
  });
});

const createUniversity = asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const code = normalizeUniversityCode(req.body?.code);
  if (name.length < 2 || name.length > 100) {
    res.status(400);
    throw new Error("University name must be between 2 and 100 characters.");
  }
  if (!code) {
    res.status(400);
    throw new Error("University code must be 6-32 letters, numbers, or hyphens.");
  }
  if (await University.exists({ codeHash: hashUniversityCode(code) })) {
    res.status(409);
    throw new Error("That university code is already in use.");
  }

  const university = await University.create({
    name,
    codeHash: hashUniversityCode(code),
    codeHint: code.slice(-4),
    createdBy: req.user._id,
  });
  res.status(201).json({
    _id: university._id,
    name: university.name,
    codeHint: university.codeHint,
    isActive: university.isActive,
    createdAt: university.createdAt,
    userCount: 0,
    universityCode: code,
  });
});

const updateUniversity = asyncHandler(async (req, res) => {
  const allowed = new Set(["name", "code", "isActive"]);
  if (!req.body || Object.keys(req.body).some((key) => !allowed.has(key))) {
    res.status(400);
    throw new Error("One or more university fields cannot be changed here.");
  }
  const university = await University.findById(req.params.id);
  if (!university) {
    res.status(404);
    throw new Error("University not found.");
  }
  if (req.body.name !== undefined) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (name.length < 2 || name.length > 100) {
      res.status(400);
      throw new Error("University name must be between 2 and 100 characters.");
    }
    university.name = name;
  }
  if (req.body.isActive !== undefined) {
    if (typeof req.body.isActive !== "boolean") {
      res.status(400);
      throw new Error("University status must be active or inactive.");
    }
    university.isActive = req.body.isActive;
  }

  let universityCode;
  if (req.body.code !== undefined) {
    universityCode = normalizeUniversityCode(req.body.code);
    if (!universityCode) {
      res.status(400);
      throw new Error("University code must be 6-32 letters, numbers, or hyphens.");
    }
    const codeHash = hashUniversityCode(universityCode);
    if (await University.exists({ _id: { $ne: university._id }, codeHash })) {
      res.status(409);
      throw new Error("That university code is already in use.");
    }
    university.codeHash = codeHash;
    university.codeHint = universityCode.slice(-4);
  }
  await university.save();
  res.status(200).json({
    _id: university._id,
    name: university.name,
    codeHint: university.codeHint,
    isActive: university.isActive,
    updatedAt: university.updatedAt,
    ...(universityCode ? { universityCode } : {}),
  });
});

const createAdditionalAdmin = asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const faceDescriptor = normalizeFaceDescriptor(req.body?.faceDescriptor);
  const faceReviewPhoto = normalizeFaceReviewPhoto(req.body?.faceReviewPhoto);
  if (
    !validateName(name) ||
    !email ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    req.body?.faceEnrollmentConsent !== true ||
    !faceDescriptor ||
    !faceReviewPhoto
  ) {
    res.status(400);
    throw new Error("Enter valid account details and complete face/selfie enrollment with consent.");
  }
  if (await User.exists({ email })) {
    res.status(409);
    throw new Error("That email address is already in use.");
  }
  const user = await User.create({
    name,
    email,
    password,
    role: "admin",
    status: "pending",
    faceDescriptor,
    faceReviewPhoto,
  });
  res.status(201).json(publicAdminUser(user));
});

const getAdminFaceReviewPhoto = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: "admin" })
    .select("+faceReviewPhoto");
  if (!user?.faceReviewPhoto) {
    res.status(404);
    throw new Error("No pending selfie is available for this admin account.");
  }
  res.status(200).json({ photoData: user.faceReviewPhoto });
});

const approveAdditionalAdmin = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: "admin", status: "pending" })
    .select("+faceReviewPhoto");
  if (!user || !user.faceReviewPhoto) {
    res.status(404);
    throw new Error("Pending admin account or selfie not found.");
  }
  if (user._id.toString() === req.user._id.toString()) {
    res.status(403);
    throw new Error("An administrator cannot approve their own account.");
  }
  user.status = "active";
  user.faceReviewPhoto = undefined;
  await user.save();
  res.status(200).json(publicAdminUser(user));
});

const triggerUserPasswordReset = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id,
    role: { $in: ["student", "teacher"] },
    status: { $ne: "blocked" },
  }).select("+passwordResetTokenHash");
  if (!user) {
    res.status(404);
    throw new Error("Active teacher or student account not found.");
  }

  const resetToken = jwt.sign(
    { userId: user._id.toString(), purpose: "admin-password-reset" },
    process.env.JWT_SECRET,
    { expiresIn: "20m", jwtid: randomUUID() },
  );
  user.passwordResetTokenHash = createHash("sha256").update(resetToken).digest("hex");
  await user.save();
  await Notification.create({
    userId: user._id,
    type: "admin_password_reset",
    title: "Password reset requested",
    message: "An administrator requested a password reset for your account. Open this notification to choose a new password.",
    href: "/auth/forgot-password",
    data: { resetToken },
  });
  res.status(200).json({ message: "A one-time password reset link was sent to the user's notifications." });
});

const getAdminActivity = asyncHandler(async (req, res) => {
  const [universityCount, userCount, teacherCount, studentCount, examCount, resultCount, alertCount, recentResults, recentAlerts] =
    await Promise.all([
      University.countDocuments(),
      User.countDocuments({ role: { $in: ["teacher", "student"] } }),
      User.countDocuments({ role: "teacher" }),
      User.countDocuments({ role: "student" }),
      Exam.countDocuments(),
      Result.countDocuments(),
      CheatingLog.countDocuments({
        $or: [
          { noFaceCount: { $gt: 0 } },
          { multipleFaceCount: { $gt: 0 } },
          { cellPhoneCount: { $gt: 0 } },
          { prohibitedObjectCount: { $gt: 0 } },
          { faceMismatchCount: { $gt: 0 } },
          { tabSwitchCount: { $gt: 0 } },
        ],
      }),
      Result.find({})
        .select("examId userId percentage examStatus submittedAt createdAt universityId")
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
      CheatingLog.find({})
        .select("examId studentId username email noFaceCount multipleFaceCount cellPhoneCount prohibitedObjectCount faceMismatchCount tabSwitchCount updatedAt universityId")
        .populate("studentId", "name email")
        .sort({ updatedAt: -1 })
        .limit(25)
        .lean(),
    ]);

  res.status(200).json({
    counts: { universityCount, userCount, teacherCount, studentCount, examCount, resultCount, alertCount },
    recentResults,
    recentAlerts,
  });
});

const getAdminActivityLogs = asyncHandler(async (req, res) => {
  const type = req.query.type || "activity";
  if (!["activity", "monitoring", "results", "progress"].includes(type)) {
    res.status(400);
    throw new Error("Choose activity, monitoring, results, or progress logs.");
  }
  const page = Number(req.query.page || 1);
  const pageSize = Number(req.query.pageSize || 25);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  ) {
    res.status(400);
    throw new Error("Page must be positive and page size must be from 1 to 100.");
  }
  const skip = (page - 1) * pageSize;
  const model = {
    activity: UserActivity,
    monitoring: CheatingLog,
    results: Result,
    progress: ExamProgress,
  }[type];
  const projections = {
    activity: "actorId actorName actorRole action summary universityId examId sectionId createdAt",
    monitoring: "studentId username examId noFaceCount multipleFaceCount cellPhoneCount prohibitedObjectCount faceMismatchCount tabSwitchCount updatedAt createdAt",
    results: "userId examId percentage examStatus submittedAt universityId createdAt updatedAt",
    progress: "userId examId status answeredCount totalCount startedAt lastActivityAt completedAt createdAt",
  };
  const [total, records] = await Promise.all([
    model.countDocuments({}),
    model.find({})
      .select(projections[type])
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate(
        type === "monitoring" ? "studentId" : type === "activity" ? "actorId" : "userId",
        "name",
      )
      .lean(),
  ]);
  res.status(200).json({ type, page, pageSize, total, records });
});

export {
  registerFirstAdmin,
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  getUniversities,
  getUnassignedLegacyExams,
  assignLegacyExam,
  createUniversity,
  updateUniversity,
  createAdditionalAdmin,
  getAdminFaceReviewPhoto,
  approveAdditionalAdmin,
  triggerUserPasswordReset,
  getAdminActivity,
  getAdminActivityLogs,
};
