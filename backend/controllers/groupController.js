import asyncHandler from "express-async-handler";
import { randomBytes } from "crypto";
import University from "../models/universityModel.js";
import User from "../models/userModel.js";
import TeacherGroup from "../models/teacherGroupModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import Notification from "../models/notificationModel.js";
import { hashUniversityCode, normalizeUniversityCode } from "../utils/universityCode.js";
import {
  canAccessStudentGroup,
  getAccessibleStudentGroupIds,
} from "../utils/groupAccess.js";
import recordUserActivity from "../utils/recordUserActivity.js";

const createJoinCode = (prefix) => `${prefix}-${randomBytes(8).toString("hex").toUpperCase()}`;

const getAdminTeacherGroups = asyncHandler(async (_req, res) => {
  const groups = await TeacherGroup.find({})
    .populate("universityId", "name")
    .sort({ createdAt: -1 })
    .lean();
  const groupsWithTeachers = await Promise.all(
    groups.map(async (group) => {
      const members = await TeacherGroupMembership.find({ teacherGroupId: group._id })
        .populate("teacherId", "name email status")
        .select("teacherId status codeHint createdAt acceptedAt")
        .lean();
      const studentGroups = await StudentGroup.find({
        teacherGroupId: group._id,
        isActive: true,
      })
        .select("_id name universityId codeHint")
        .sort({ name: 1 })
        .lean();
      return {
        ...group,
        studentGroups,
        teachers: members
          .filter((member) => member.teacherId)
          .map((member) => ({
            ...member.teacherId,
            membershipStatus: member.status,
            codeHint: member.codeHint,
            invitedAt: member.createdAt,
            acceptedAt: member.acceptedAt,
          })),
      };
    })
  );
  res.status(200).json(groupsWithTeachers);
});

const createTeacherGroup = asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const { universityId } = req.body || {};
  if (name.length < 2 || name.length > 100) {
    res.status(400);
    throw new Error("Teacher group name must be between 2 and 100 characters.");
  }
  if (!universityId) {
    res.status(400);
    throw new Error("Choose a university for this teacher group.");
  }
  const university = await University.findOne({ _id: universityId, isActive: true });
  if (!university) {
    res.status(400);
    throw new Error("Choose an active university.");
  }
  if (await TeacherGroup.exists({ universityId, name })) {
    res.status(409);
    throw new Error("A teacher group with this name already exists at the university.");
  }
  const group = await TeacherGroup.create({
    name,
    universityId: university._id,
    createdBy: req.user._id,
  });
  res.status(201).json({
    _id: group._id,
    name: group.name,
    universityId: group.universityId,
    universityName: university.name,
    isActive: group.isActive,
    createdAt: group.createdAt,
    teachers: [],
  });
});

const inviteTeacherToGroup = asyncHandler(async (req, res) => {
  const group = await TeacherGroup.findOne({ _id: req.params.groupId, isActive: true });
  if (!group) {
    res.status(404);
    throw new Error("Active teacher group not found.");
  }
  const teacher = await User.findOne({ _id: req.body?.teacherId, role: "teacher" });
  if (!teacher) {
    res.status(404);
    throw new Error("Teacher account not found.");
  }
  if (teacher.status === "blocked") {
    res.status(409);
    throw new Error("A blocked teacher cannot be approved or invited.");
  }
  if (
    teacher.universityId &&
    teacher.universityId.toString() !== group.universityId.toString()
  ) {
    res.status(409);
    throw new Error("This teacher is already assigned to another university.");
  }

  let membership = await TeacherGroupMembership.findOne({
    teacherId: teacher._id,
    teacherGroupId: group._id,
  });
  if (membership?.status === "active") {
    res.status(409);
    throw new Error("This teacher has already joined the teacher group.");
  }

  const code = createJoinCode("TEACHER");
  if (membership) {
    membership.inviteCodeHash = hashUniversityCode(code);
    membership.codeHint = code.slice(-4);
    membership.status = "invited";
    membership.invitedBy = req.user._id;
    membership.acceptedAt = null;
    await membership.save();
    await Notification.deleteMany({
      userId: teacher._id,
      type: "teacher_group_invite",
      "data.teacherGroupMembershipId": membership._id.toString(),
    });
  } else {
    membership = await TeacherGroupMembership.create({
      teacherId: teacher._id,
      teacherGroupId: group._id,
      universityId: group.universityId,
      inviteCodeHash: hashUniversityCode(code),
      codeHint: code.slice(-4),
      status: "invited",
      invitedBy: req.user._id,
    });
  }

  teacher.status = "active";
  await teacher.save();
  const university = await University.findById(group.universityId).select("name");
  await Notification.create({
    userId: teacher._id,
    type: "teacher_group_invite",
    title: "Join your university and teacher group",
    message: `You are approved to join ${university.name} / ${group.name}. Enter this one-time code in Join University: ${code}`,
    href: "/join-university",
    data: {
      code,
      teacherGroupMembershipId: membership._id.toString(),
      teacherGroupId: group._id.toString(),
      universityId: group.universityId.toString(),
    },
  });

  res.status(201).json({
    teacherId: teacher._id,
    teacherName: teacher.name,
    teacherGroupId: group._id,
    universityId: group.universityId,
    codeHint: membership.codeHint,
    status: membership.status,
    message: "Teacher approved. A one-time university join code was sent to their notifications.",
  });
});

const getMyGroups = asyncHandler(async (req, res) => {
  if (req.user.role === "teacher") {
    const memberships = await TeacherGroupMembership.find({
      teacherId: req.user._id,
      status: "active",
    })
      .populate("teacherGroupId", "name universityId isActive")
      .lean();
    const groups = memberships
      .filter((membership) => membership.teacherGroupId?.isActive)
      .map((membership) => ({
        _id: membership.teacherGroupId._id,
        name: membership.teacherGroupId.name,
        universityId: membership.teacherGroupId.universityId,
        membershipId: membership._id,
      }));
    const studentGroups = await StudentGroup.find({
      teacherGroupId: { $in: groups.map((group) => group._id) },
      isActive: true,
    })
      .select("_id name teacherGroupId universityId codeHint")
      .sort({ name: 1 })
      .lean();
    res.status(200).json({ teacherGroups: groups, studentGroups });
    return;
  }

  if (req.user.role === "student") {
    const memberships = await StudentGroupMembership.find({ studentId: req.user._id })
      .populate({
        path: "studentGroupId",
        select: "name universityId teacherGroupId isActive",
        populate: { path: "teacherGroupId", select: "name" },
      })
      .sort({ createdAt: -1 })
      .lean();
    const visibleMemberships = req.user.activeStudentGroupId
      ? memberships.filter(
          (membership) =>
            membership.studentGroupId?._id?.toString() === req.user.activeStudentGroupId.toString(),
        )
      : memberships.slice(0, 1);
    res.status(200).json({
      memberships: visibleMemberships
        .filter((membership) => membership.studentGroupId?.isActive)
        .map((membership) => ({
          _id: membership._id,
          status: membership.status,
          joinedAt: membership.createdAt,
          group: {
            _id: membership.studentGroupId._id,
            name: membership.studentGroupId.name,
            teacherGroupName: membership.studentGroupId.teacherGroupId?.name || "",
            universityId: membership.studentGroupId.universityId,
          },
        })),
    });
    return;
  }
  res.status(200).json({ teacherGroups: [], studentGroups: [], memberships: [] });
});

const joinUniversity = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher") {
    res.status(403);
    throw new Error("Only teachers can join a university with this invite.");
  }
  const code = normalizeUniversityCode(req.body?.code);
  if (!code) {
    res.status(400);
    throw new Error("Enter a valid university invitation code.");
  }
  const membership = await TeacherGroupMembership.findOne({
    teacherId: req.user._id,
    inviteCodeHash: hashUniversityCode(code),
    status: "invited",
  });
  if (!membership) {
    res.status(400);
    throw new Error("This code is invalid, expired, or not assigned to your account.");
  }
  if (
    req.user.universityId &&
    req.user.universityId.toString() !== membership.universityId.toString()
  ) {
    res.status(409);
    throw new Error("Your account is already assigned to another university.");
  }
  const [university, group] = await Promise.all([
    University.findOne({ _id: membership.universityId, isActive: true }),
    TeacherGroup.findOne({ _id: membership.teacherGroupId, isActive: true }),
  ]);
  if (!university || !group) {
    res.status(409);
    throw new Error("The assigned university or teacher group is inactive.");
  }
  req.user.universityId = university._id;
  req.user.status = "active";
  await req.user.save();
  membership.status = "active";
  membership.acceptedAt = new Date();
  await membership.save();
  await Notification.updateMany(
    {
      userId: req.user._id,
      type: "teacher_group_invite",
      "data.teacherGroupMembershipId": membership._id.toString(),
    },
    {
      $set: {
        "data.code": "",
        message: "Invitation code used. You have joined the assigned university and teacher group.",
        readAt: new Date(),
      },
    }
  );
  res.status(200).json({
    universityId: university._id,
    universityName: university.name,
    teacherGroupId: group._id,
    teacherGroupName: group.name,
    status: "active",
    message: "You joined your university and teacher group.",
  });
});

const createStudentGroup = asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const teacherGroupId = req.body?.teacherGroupId;
  const code = normalizeUniversityCode(req.body?.code);
  if (name.length < 2 || name.length > 100) {
    res.status(400);
    throw new Error("Section name must be between 2 and 100 characters.");
  }
  const teacherGroup = await TeacherGroup.findOne({
    _id: teacherGroupId,
    universityId: req.user.universityId,
    isActive: true,
  });
  if (!teacherGroup || !(await canAccessStudentGroup(req.user, {
    universityId: teacherGroup.universityId,
    teacherGroupId: teacherGroup._id,
  }))) {
    res.status(404);
    throw new Error("Teacher group not found in your assignments.");
  }
  if (await StudentGroup.exists({ teacherGroupId, name })) {
    res.status(409);
    throw new Error("A section with this name already exists in the teacher group.");
  }
  if (!code) {
    res.status(400);
    throw new Error("Choose a section code with 6-32 letters, numbers, or hyphens.");
  }
  if (await StudentGroup.exists({ joinCodeHash: hashUniversityCode(code) })) {
    res.status(409);
    throw new Error("That section code is already in use.");
  }
  const studentGroup = await StudentGroup.create({
    name,
    teacherGroupId: teacherGroup._id,
    universityId: teacherGroup.universityId,
    createdBy: req.user._id,
    joinCodeHash: hashUniversityCode(code),
    codeHint: code.slice(-4),
  });
  await recordUserActivity(req.user, "section_created", `Created student section ${name}.`, {
    universityId: teacherGroup.universityId,
    sectionId: studentGroup._id,
  });
  res.status(201).json({
    _id: studentGroup._id,
    name: studentGroup.name,
    teacherGroupId: studentGroup.teacherGroupId,
    universityId: studentGroup.universityId,
    codeHint: studentGroup.codeHint,
    joinCode: code,
    isActive: studentGroup.isActive,
  });
});

const rotateStudentGroupCode = asyncHandler(async (req, res) => {
  const studentGroup = await StudentGroup.findById(req.params.groupId);
  if (!studentGroup || !(await canAccessStudentGroup(req.user, studentGroup))) {
    res.status(404);
    throw new Error("Section not found in your assignments.");
  }
  const code = req.body?.code
    ? normalizeUniversityCode(req.body.code)
    : createJoinCode("STUDENT");
  if (!code) {
    res.status(400);
    throw new Error("Choose a section code with 6-32 letters, numbers, or hyphens.");
  }
  if (await StudentGroup.exists({
    _id: { $ne: studentGroup._id },
    joinCodeHash: hashUniversityCode(code),
  })) {
    res.status(409);
    throw new Error("That section code is already in use.");
  }
  studentGroup.joinCodeHash = hashUniversityCode(code);
  studentGroup.codeHint = code.slice(-4);
  await studentGroup.save();
  res.status(200).json({
    _id: studentGroup._id,
    codeHint: studentGroup.codeHint,
    joinCode: code,
  });
});

const adminRotateStudentGroupCode = asyncHandler(async (req, res) => {
  const studentGroup = await StudentGroup.findById(req.params.groupId);
  if (!studentGroup) {
    res.status(404);
    throw new Error("Student section not found.");
  }
  const code = req.body?.code
    ? normalizeUniversityCode(req.body.code)
    : createJoinCode("STUDENT");
  if (!code) {
    res.status(400);
    throw new Error("Choose a section code with 6-32 letters, numbers, or hyphens.");
  }
  if (await StudentGroup.exists({
    _id: { $ne: studentGroup._id },
    joinCodeHash: hashUniversityCode(code),
  })) {
    res.status(409);
    throw new Error("That section code is already in use.");
  }
  studentGroup.joinCodeHash = hashUniversityCode(code);
  studentGroup.codeHint = code.slice(-4);
  await studentGroup.save();
  res.status(200).json({
    _id: studentGroup._id,
    codeHint: studentGroup.codeHint,
    joinCode: code,
  });
});

const joinStudentGroup = asyncHandler(async (req, res) => {
  if (req.user.role !== "student") {
    res.status(403);
    throw new Error("Only students can join a student section.");
  }
  const code = normalizeUniversityCode(req.body?.code);
  if (!code) {
    res.status(400);
    throw new Error("Enter a valid student section code.");
  }
  const group = await StudentGroup.findOne({
    joinCodeHash: hashUniversityCode(code),
    isActive: true,
  });
  if (!group) {
    res.status(400);
    throw new Error("Invalid or revoked section code.");
  }
  if (req.user.universityId && req.user.universityId.toString() !== group.universityId.toString()) {
    res.status(403);
    throw new Error("You can only join sections in your assigned university.");
  }
  const existing = await StudentGroupMembership.findOne({
    studentId: req.user._id,
    studentGroupId: group._id,
  });
  if (existing) {
    if (existing.status === "blocked") {
      res.status(403);
      throw new Error("Your request to join this section was blocked.");
    }
    const existingMembership = await StudentGroupMembership.findOne({
      studentId: req.user._id,
      status: { $in: ["pending", "approved"] },
    }).sort({ approvedAt: 1, createdAt: 1 });
    if (existingMembership && existingMembership.studentGroupId.toString() !== group._id.toString()) {
      res.status(409);
      throw new Error("Students can join only one section. Ask an administrator to move your account if needed.");
    }
    res.status(200).json({
      membershipId: existing._id,
      studentGroupId: group._id,
      status: existing.status,
      message: existing.status === "approved"
        ? "You already belong to this section."
        : "Your request is already waiting for teacher approval.",
    });
    return;
  }

  const university = await University.findOne({ _id: group.universityId, isActive: true });
  const teacherGroup = await TeacherGroup.findOne({
    _id: group.teacherGroupId,
    isActive: true,
  });
  if (!university || !teacherGroup) {
    res.status(409);
    throw new Error("This section is no longer active.");
  }
  if (!req.user.universityId) {
    req.user.universityId = group.universityId;
    await req.user.save();
  }
  const claimedStudent = await User.findOneAndUpdate(
    {
    _id: req.user._id,
    $or: [
      { activeStudentGroupId: null },
      { activeStudentGroupId: group._id },
    ],
    },
    { $set: { activeStudentGroupId: group._id } },
    { new: true },
  );
  if (!claimedStudent) {
    res.status(409);
    throw new Error("Students can join only one section.");
  }
  let membership;
  try {
    membership = await StudentGroupMembership.create({
    studentId: req.user._id,
    studentGroupId: group._id,
    status: "pending",
    });
  } catch (error) {
    const activeMembership = await StudentGroupMembership.exists({
    studentId: req.user._id,
    status: { $in: ["pending", "approved"] },
    });
    if (!activeMembership) {
    await User.updateOne(
      { _id: req.user._id, activeStudentGroupId: group._id },
      { $set: { activeStudentGroupId: null } },
    );
    }
    if (error?.code === 11000) {
    res.status(409);
    throw new Error("This student already has an active section membership.");
    }
    throw error;
  }
  await recordUserActivity(
    req.user,
    "section_join_requested",
    `Requested to join section ${group.name}.`,
    { universityId: group.universityId, sectionId: group._id },
  );
  const teachers = await TeacherGroupMembership.find({
    teacherGroupId: group.teacherGroupId,
    status: "active",
  }).select("teacherId");
  if (teachers.length > 0) {
    await Notification.insertMany(
      teachers.map(({ teacherId }) => ({
        userId: teacherId,
        type: "student_group_join",
        title: "Student requested to join a section",
        message: `${req.user.name} requested to join ${group.name}.`,
        href: "/teacher-groups",
        data: { membershipId: membership._id.toString(), studentGroupId: group._id.toString() },
      }))
    );
  }
  res.status(201).json({
    membershipId: membership._id,
    studentGroupId: group._id,
    status: membership.status,
    universityId: group.universityId,
    message: "Your request was sent to the teacher for approval.",
  });
});

const getPendingGroupStudents = asyncHandler(async (req, res) => {
  const group = req.params.groupId ? await StudentGroup.findById(req.params.groupId) : null;
  if (req.params.groupId && (!group || !(await canAccessStudentGroup(req.user, group)))) {
    res.status(404);
    throw new Error("Section not found in your assignments.");
  }
  const groupIds = group
    ? [group._id]
    : (await getAccessibleStudentGroupIds(req.user)) || [];
  if (groupIds.length === 0) {
    res.status(200).json([]);
    return;
  }
  const memberships = await StudentGroupMembership.find({
    studentGroupId: { $in: groupIds },
    status: "pending",
  })
    .populate("studentId", "name email studentId createdAt")
    .populate("studentGroupId", "name")
    .sort({ createdAt: 1 })
    .lean();
  res.status(200).json(
    memberships
      .filter((membership) => membership.studentId)
      .map((membership) => ({
        _id: membership._id,
        student: membership.studentId,
        group: membership.studentGroupId,
        requestedAt: membership.createdAt,
      }))
  );
});

const approveGroupStudent = asyncHandler(async (req, res) => {
  const membership = await StudentGroupMembership.findOne({
    _id: req.params.membershipId,
    status: "pending",
  }).populate("studentGroupId");
  if (!membership || !(await canAccessStudentGroup(req.user, membership.studentGroupId))) {
    res.status(404);
    throw new Error("Pending section membership not found.");
  }
  const student = await User.findById(membership.studentId);
  if (!student) {
    res.status(404);
    throw new Error("Student account not found.");
  }
  if (
    student.activeStudentGroupId &&
    student.activeStudentGroupId.toString() !== membership.studentGroupId._id.toString()
  ) {
    res.status(409);
    throw new Error("This student already belongs to another section.");
  }
  if (!student.activeStudentGroupId) {
    student.activeStudentGroupId = membership.studentGroupId._id;
    await student.save();
  }
  membership.status = "approved";
  membership.approvedBy = req.user._id;
  membership.approvedAt = new Date();
  await membership.save();
  await recordUserActivity(req.user, "student_approved", `Approved ${student.name} for ${membership.studentGroupId.name}.`, {
    universityId: membership.studentGroupId.universityId,
    sectionId: membership.studentGroupId._id,
  });
  if (student?.status === "pending") {
    student.status = "active";
    await student.save();
  }
  await Notification.create({
    userId: membership.studentId,
    type: "student_group_approved",
    title: "You were approved to join a section",
    message: `Your request to join ${membership.studentGroupId.name} was approved.`,
    href: "/student-groups",
    data: { studentGroupId: membership.studentGroupId._id.toString() },
  });
  res.status(200).json({ membershipId: membership._id, status: membership.status });
});

export {
  getAdminTeacherGroups,
  createTeacherGroup,
  inviteTeacherToGroup,
  getMyGroups,
  joinUniversity,
  createStudentGroup,
  rotateStudentGroupCode,
  adminRotateStudentGroupCode,
  joinStudentGroup,
  getPendingGroupStudents,
  approveGroupStudent,
};
