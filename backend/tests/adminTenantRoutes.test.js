import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import User from "../models/userModel.js";
import University from "../models/universityModel.js";
import Exam from "../models/examModel.js";
import Question from "../models/quesModel.js";
import Result from "../models/resultModel.js";
import CheatingLog from "../models/cheatingLogModel.js";
import EvidenceFile from "../models/evidenceFileModel.js";
import CodingQuestion from "../models/codingQuestionModel.js";
import TeacherGroup from "../models/teacherGroupModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import Notification from "../models/notificationModel.js";
import UserActivity from "../models/userActivityModel.js";
import Resource from "../models/resourceModel.js";
import adminRoutes from "../routes/adminRoutes.js";
import examRoutes from "../routes/examRoutes.js";
import resultRoutes from "../routes/resultRoutes.js";
import codingRoutes from "../routes/codingRoutes.js";
import userRoutes from "../routes/userRoutes.js";
import groupRoutes from "../routes/groupRoutes.js";
import notificationRoutes from "../routes/notificationRoutes.js";
import resourceRoutes from "../routes/resourceRoutes.js";
import profileRoutes from "../routes/profileRoutes.js";
import { errorHandler, notFound } from "../middleware/errorMiddleware.js";
import { hashUniversityCode } from "../utils/universityCode.js";
import ensureTeacherGroupMembershipIndexes from "../utils/ensureTeacherGroupMembershipIndexes.js";

process.env.JWT_SECRET = "admin-tenant-route-test-secret";
process.env.ADMIN_BOOTSTRAP_KEY = "test-only-protected-bootstrap-key";

let memoryServer;
let server;
let baseUrl;

const request = (path, { method = "GET", cookie, body } = {}) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

const faceEnrollment = {
  faceDescriptor: Array(128).fill(0.1),
  faceEnrollmentConsent: true,
};
const reviewPhoto = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";

before(async () => {
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri());
  await ensureTeacherGroupMembershipIndexes();
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/users", userRoutes);
  app.use("/api/groups", groupRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/resources", resourceRoutes);
  app.use("/api/profiles", profileRoutes);
  app.use("/api/users", examRoutes);
  app.use("/api/users", resultRoutes);
  app.use("/api/coding", codingRoutes);
  app.use("/api/admin", adminRoutes);
  app.use(notFound);
  app.use(errorHandler);
  server = await new Promise((resolve) => {
    const listener = app.listen(0, () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
});

test("uses the shared university signup code and assigns teachers without invitation codes", async () => {
  const rejectedBootstrap = await request("/api/admin/bootstrap", {
    method: "POST",
    body: {
      name: "First Admin",
      email: "  admin@gmail.com  ",
      password: "admin-password-123",
      bootstrapKey: "wrong-key",
      ...faceEnrollment,
      faceReviewPhoto: reviewPhoto,
    },
  });
  assert.equal(rejectedBootstrap.status, 403);

  const bootstrap = await request("/api/admin/bootstrap", {
    method: "POST",
    body: {
      name: "First Admin",
      email: "  admin@gmail.com  ",
      password: "admin-password-123",
      bootstrapKey: process.env.ADMIN_BOOTSTRAP_KEY,
      ...faceEnrollment,
      faceReviewPhoto: reviewPhoto,
    },
  });
  assert.equal(bootstrap.status, 201);
  const admin = await bootstrap.json();
  const adminCookie = `jwt=${jwt.sign({ userId: admin._id }, process.env.JWT_SECRET)}`;

  const secondBootstrap = await request("/api/admin/bootstrap", {
    method: "POST",
    body: {
      name: "Another Admin",
      email: "another-admin@example.com",
      password: "another-admin-password-123",
      bootstrapKey: process.env.ADMIN_BOOTSTRAP_KEY,
      ...faceEnrollment,
      faceReviewPhoto: reviewPhoto,
    },
  });
  assert.equal(secondBootstrap.status, 409);

  const adminLogin = await request("/api/users/auth/admin", {
    method: "POST",
    body: { identifier: "admin@gmail.com", password: "admin-password-123" },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal((await adminLogin.json()).role, "admin");

  const regularLogin = await request("/api/users/auth", {
    method: "POST",
    body: { identifier: "admin@gmail.com", password: "admin-password-123" },
  });
  assert.equal(regularLogin.status, 403);

  const firstUniversityResponse = await request("/api/admin/universities", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "North University", code: "NORTH-001" },
  });
  assert.equal(firstUniversityResponse.status, 201);
  const firstUniversity = await firstUniversityResponse.json();
  assert.equal(firstUniversity.universityCode, "NORTH-001");
  const storedUniversity = await University.findById(firstUniversity._id).select("+codeHash");
  assert.equal(storedUniversity.codeHash, hashUniversityCode("NORTH-001"));
  assert.notEqual(storedUniversity.codeHash, firstUniversity.universityCode);

  const secondUniversityResponse = await request("/api/admin/universities", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "South University", code: "SOUTH-001" },
  });
  assert.equal(secondUniversityResponse.status, 201);
  const secondUniversity = await secondUniversityResponse.json();

  const managedStudentResponse = await request("/api/admin/users", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "Managed North Student",
      email: "managed-north@example.com",
      password: "managed-student-password-123",
      role: "student",
      studentId: "MANAGED-NORTH-001",
      universityId: firstUniversity._id,
      faceDescriptor: Array(128).fill(0.1),
      faceEnrollmentConsent: true,
    },
  });
  assert.equal(managedStudentResponse.status, 201);
  const managedStudent = await managedStudentResponse.json();
  assert.equal(managedStudent.universityName, "North University");
  assert.equal(managedStudent.status, "pending");
  assert.equal("password" in managedStudent, false);
  assert.equal("faceDescriptor" in managedStudent, false);

  const updateManagedStudent = await request(`/api/admin/users/${managedStudent._id}`, {
    method: "PUT",
    cookie: adminCookie,
    body: { name: "Updated North Student", status: "active" },
  });
  assert.equal(updateManagedStudent.status, 200);
  assert.equal((await updateManagedStudent.json()).name, "Updated North Student");

  const deleteManagedStudent = await request(`/api/admin/users/${managedStudent._id}`, {
    method: "DELETE",
    cookie: adminCookie,
  });
  assert.equal(deleteManagedStudent.status, 200);
  assert.equal(await User.findById(managedStudent._id), null);

  const additionalAdminResponse = await request("/api/admin/admins", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "Additional Admin",
      email: "additional-admin@example.com",
      password: "additional-admin-password-123",
      ...faceEnrollment,
      faceReviewPhoto: reviewPhoto,
    },
  });
  assert.equal(additionalAdminResponse.status, 201);
  const additionalAdmin = await additionalAdminResponse.json();
  assert.equal(additionalAdmin.role, "admin");
  assert.equal(additionalAdmin.status, "pending");
  const adminApproval = await request(`/api/admin/admins/${additionalAdmin._id}/approve`, {
    method: "PUT",
    cookie: adminCookie,
  });
  assert.equal(adminApproval.status, 200);

  const teacherRegistrationDetails = {
    name: "North Teacher",
    email: "north-teacher@example.com",
    phoneNumber: "+14155550101",
    password: "teacher-password-123",
    role: "teacher",
    teacherId: "T-NORTH-001",
    faceDescriptor: Array(128).fill(0.1),
  };
  const teacherSignupWithoutUniversityCode = await request("/api/users", {
    method: "POST",
    body: teacherRegistrationDetails,
  });
  assert.equal(teacherSignupWithoutUniversityCode.status, 400);

  const teacherSignup = await request("/api/users", {
    method: "POST",
    body: {
      ...teacherRegistrationDetails,
      universityCode: "NORTH-001",
    },
  });
  assert.equal(teacherSignup.status, 201);
  const teacher = await teacherSignup.json();
  assert.equal(teacher.status, "pending");
  assert.equal(teacher.universityId, firstUniversity._id);
  const teacherGroupResponse = await request("/api/admin/teacher-groups", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "North Teaching Team", universityId: firstUniversity._id },
  });
  assert.equal(teacherGroupResponse.status, 201);
  const teacherGroup = await teacherGroupResponse.json();
  const assignTeacherResponse = await request(
    `/api/admin/teacher-groups/${teacherGroup._id}/teachers`,
    {
      method: "POST",
      cookie: adminCookie,
      body: { teacherId: teacher._id },
    },
  );
  assert.equal(assignTeacherResponse.status, 201);
  assert.equal((await assignTeacherResponse.json()).status, "active");
  const teacherCookie = `jwt=${jwt.sign({ userId: teacher._id }, process.env.JWT_SECRET)}`;
  const teacherNotification = await Notification.findOne({
    userId: teacher._id,
    type: "teacher_group_approved",
  });
  assert.ok(teacherNotification);
  assert.equal(teacherNotification.data.code, undefined);
  const sharedCodeAtJoinPage = await request("/api/groups/join-university", {
    method: "POST",
    cookie: teacherCookie,
    body: { code: "NORTH-001" },
  });
  assert.equal(sharedCodeAtJoinPage.status, 400);
  const teacherGroupMembership = await TeacherGroupMembership.findOne({
    teacherId: teacher._id,
    teacherGroupId: teacherGroup._id,
  });
  assert.equal(teacherGroupMembership.status, "active");
  assert.equal(teacherGroupMembership.codeHint, "");
  const secondTeacherGroupResponse = await request("/api/admin/teacher-groups", {
    method: "POST",
    cookie: adminCookie,
    body: { name: "North Teaching Team 2", universityId: firstUniversity._id },
  });
  assert.equal(secondTeacherGroupResponse.status, 201);
  const secondTeacherGroup = await secondTeacherGroupResponse.json();
  const secondAssignment = await request(
    `/api/admin/teacher-groups/${secondTeacherGroup._id}/teachers`,
    {
      method: "POST",
      cookie: adminCookie,
      body: { teacherId: teacher._id },
    },
  );
  assert.equal(secondAssignment.status, 201);
  assert.equal(
    await TeacherGroupMembership.countDocuments({ teacherId: teacher._id }),
    2,
  );
  const sectionResponse = await request("/api/groups", {
    method: "POST",
    cookie: teacherCookie,
    body: { name: "North Section A", teacherGroupId: teacherGroup._id, code: "NORTH-SECTION-A" },
  });
  assert.equal(sectionResponse.status, 201);
  const northStudentGroup = await sectionResponse.json();
  const nonGmailLogin = await request("/api/users/auth", {
    method: "POST",
    body: { identifier: teacher.email, password: "teacher-password-123" },
  });
  assert.equal(nonGmailLogin.status, 200);
  assert.equal((await nonGmailLogin.json()).role, "teacher");
  const passwordResetRequest = await request(`/api/admin/users/${teacher._id}/password-reset`, {
    method: "POST",
    cookie: adminCookie,
  });
  assert.equal(passwordResetRequest.status, 200);
  const passwordResetNotice = await Notification.findOne({
    userId: teacher._id,
    type: "admin_password_reset",
  });
  assert.ok(passwordResetNotice?.data?.resetToken);
  assert.equal(passwordResetNotice.message.includes(passwordResetNotice.data.resetToken), false);
  const completePasswordReset = await request("/api/users/password/reset", {
    method: "POST",
    body: {
      resetToken: passwordResetNotice.data.resetToken,
      password: "teacher-password-updated-456",
    },
  });
  assert.equal(completePasswordReset.status, 200);
  const oldPasswordLogin = await request("/api/users/auth", {
    method: "POST",
    body: { identifier: teacher.email, password: "teacher-password-123" },
  });
  assert.equal(oldPasswordLogin.status, 401);
  const updatedPasswordLogin = await request("/api/users/auth", {
    method: "POST",
    body: { identifier: teacher.email, password: "teacher-password-updated-456" },
  });
  assert.equal(updatedPasswordLogin.status, 200);

  const invalidGmailLogin = await request("/api/users/auth", {
    method: "POST",
    body: { identifier: "bad..dots@gmail.com", password: "some-password-123" },
  });
  assert.equal(invalidGmailLogin.status, 400);

  const studentSignup = await request("/api/users", {
    method: "POST",
    body: {
      name: "North Student",
      email: "north-student@example.com",
      phoneNumber: "+14155550102",
      password: "student-password-123",
      role: "student",
      studentId: "NORTH-001",
      faceDescriptor: Array(128).fill(0.1),
    },
  });
  assert.equal(studentSignup.status, 201);
  const student = await studentSignup.json();
  assert.equal(student.status, "pending");
  assert.equal(student.universityId, null);
  const studentCookie = `jwt=${jwt.sign({ userId: student._id }, process.env.JWT_SECRET)}`;
  const joinStudentGroup = await request("/api/groups/join", {
    method: "POST",
    cookie: studentCookie,
    body: { code: northStudentGroup.joinCode },
  });
  assert.equal(joinStudentGroup.status, 201);
  const joinRequest = await joinStudentGroup.json();
  assert.equal(joinRequest.status, "pending");
  const pendingMembership = await StudentGroupMembership.findById(joinRequest.membershipId);
  const pendingStudentList = await request("/api/groups/pending-students", {
    cookie: teacherCookie,
  });
  assert.equal(pendingStudentList.status, 200);
  assert.ok((await pendingStudentList.json()).some((item) => item._id === pendingMembership._id.toString()));
  const approvedMembership = await request(
    `/api/groups/memberships/${pendingMembership._id}/approve`,
    { method: "PUT", cookie: teacherCookie },
  );
  assert.equal(approvedMembership.status, 200);
  assert.equal((await approvedMembership.json()).status, "approved");
  assert.ok(await Notification.findOne({ userId: student._id, type: "student_group_approved" }));
  const secondSectionResponse = await request("/api/groups", {
    method: "POST",
    cookie: teacherCookie,
    body: {
      name: "North Section A2",
      teacherGroupId: teacherGroup._id,
      code: "NORTH-SECTION-A2",
    },
  });
  assert.equal(secondSectionResponse.status, 201);
  const secondSection = await secondSectionResponse.json();
  const secondSectionJoin = await request("/api/groups/join", {
    method: "POST",
    cookie: studentCookie,
    body: { code: secondSection.joinCode },
  });
  assert.equal(secondSectionJoin.status, 409);

  const studentPeersResponse = await request("/api/profiles", { cookie: studentCookie });
  assert.equal(studentPeersResponse.status, 200);
  const studentPeers = await studentPeersResponse.json();
  assert.ok(studentPeers.some((profile) => profile._id === teacher._id.toString()));
  const teacherFeedbackResponse = await request(`/api/profiles/${teacher._id}/feedback`, {
    method: "POST",
    cookie: studentCookie,
    body: { rating: 5, feedback: "Clear and supportive." },
  });
  assert.equal(teacherFeedbackResponse.status, 200);
  const teacherProfileResponse = await request(`/api/profiles/${teacher._id}`, {
    cookie: studentCookie,
  });
  assert.equal(teacherProfileResponse.status, 200);
  const teacherProfile = await teacherProfileResponse.json();
  assert.equal(teacherProfile.feedback[0].feedback, "Clear and supportive.");
  assert.equal("email" in teacherProfile, false);

  const sharedResource = await request("/api/resources", {
    method: "POST",
    cookie: teacherCookie,
    body: {
      title: "North study guide",
      description: "Section-only notes",
      url: "https://example.com/north-guide",
      studentGroupId: northStudentGroup._id,
    },
  });
  assert.equal(sharedResource.status, 201);
  const resourceNotification = await Notification.findOne({
    userId: student._id,
    type: "resource_shared",
  });
  assert.ok(resourceNotification);

  const allManagedUsersResponse = await request("/api/admin/users", {
    cookie: adminCookie,
  });
  assert.equal(allManagedUsersResponse.status, 200);
  const allManagedUsers = await allManagedUsersResponse.json();
  assert.ok(allManagedUsers.some((user) => user.role === "teacher"));
  assert.ok(allManagedUsers.some((user) => user.role === "student"));
  assert.ok(allManagedUsers.filter((user) => user.role === "admin").length >= 2);
  assert.ok(allManagedUsers.every((user) => !("password" in user) && !("faceDescriptor" in user)));
  const activityLogs = await request("/api/admin/activity/logs?type=activity&page=1&pageSize=100", {
    cookie: adminCookie,
  });
  assert.equal(activityLogs.status, 200);
  const activityLogData = await activityLogs.json();
  assert.ok(activityLogData.records.some((entry) => entry.actorRole === "teacher"));
  assert.ok(activityLogData.records.some((entry) => entry.actorRole === "student"));
  assert.ok(await UserActivity.countDocuments({}) > 0);

  const otherTeacher = await User.create({
    name: "South Teacher",
    email: "south-teacher@example.com",
    password: "teacher-password-123",
    role: "teacher",
    universityId: secondUniversity._id,
  });
  const otherTeacherCookie = `jwt=${jwt.sign({ userId: otherTeacher._id }, process.env.JWT_SECRET)}`;
  assert.deepEqual(await (await request("/api/resources", { cookie: otherTeacherCookie })).json(), []);
  const studentResources = await request("/api/resources", { cookie: studentCookie });
  assert.equal(studentResources.status, 200);
  assert.equal((await studentResources.json()).map((resource) => resource._id).includes(
    (await sharedResource.json())._id,
  ), true);
  const southTeacherGroup = await TeacherGroup.create({
    name: "South Teaching Team",
    universityId: secondUniversity._id,
    createdBy: admin._id,
  });
  await TeacherGroupMembership.create({
    teacherId: otherTeacher._id,
    teacherGroupId: southTeacherGroup._id,
    universityId: secondUniversity._id,
    inviteCodeHash: hashUniversityCode("SOUTH-TEACHER-USED"),
    codeHint: "USED",
    status: "active",
    invitedBy: admin._id,
    acceptedAt: new Date(),
  });
  const southStudentGroup = await StudentGroup.create({
    name: "South Section A",
    teacherGroupId: southTeacherGroup._id,
    universityId: secondUniversity._id,
    createdBy: admin._id,
    joinCodeHash: hashUniversityCode("SOUTH-STUDENT-SECTION"),
    codeHint: "TION",
  });
  const secondNorthTeacher = await User.create({
    name: "North Teacher Two",
    email: "north-teacher-two@example.com",
    password: "teacher-password-123",
    role: "teacher",
    universityId: firstUniversity._id,
  });
  const secondNorthTeacherGroup = await TeacherGroup.create({
    name: "North Teaching Team Two",
    universityId: firstUniversity._id,
    createdBy: admin._id,
  });
  await TeacherGroupMembership.create({
    teacherId: secondNorthTeacher._id,
    teacherGroupId: secondNorthTeacherGroup._id,
    universityId: firstUniversity._id,
    inviteCodeHash: hashUniversityCode("NORTH-SECOND-USED"),
    codeHint: "USED",
    status: "active",
    invitedBy: admin._id,
    acceptedAt: new Date(),
  });
  const secondNorthStudentGroup = await StudentGroup.create({
    name: "North Section B",
    teacherGroupId: secondNorthTeacherGroup._id,
    universityId: firstUniversity._id,
    createdBy: admin._id,
    joinCodeHash: hashUniversityCode("NORTH-SECTION-B"),
    codeHint: "ON-B",
  });
  const secondNorthStudent = await User.create({
    name: "North Student Two",
    email: "north-student-two@example.com",
    password: "student-password-123",
    role: "student",
    studentId: "NORTH-002",
    status: "active",
    universityId: firstUniversity._id,
  });
  await StudentGroupMembership.create({
    studentId: secondNorthStudent._id,
    studentGroupId: secondNorthStudentGroup._id,
    status: "approved",
  });

  const northExam = await Exam.create({
    examName: "North exam",
    totalQuestions: 1,
    duration: 30,
    liveDate: new Date(),
    deadDate: new Date(Date.now() + 60_000),
    universityId: firstUniversity._id,
    studentGroupIds: [northStudentGroup._id],
    createdBy: teacher._id,
  });
  const progressStart = await request(`/api/users/exam/${northExam.examId}/progress`, {
    method: "POST",
    cookie: studentCookie,
    body: {
      testId: "north-section-a-live-test",
      status: "in_progress",
      answeredCount: 0,
      totalCount: 1,
    },
  });
  assert.equal(progressStart.status, 200);
  const teacherProgress = await request(`/api/users/exam/${northExam.examId}/progress`, {
    cookie: teacherCookie,
  });
  assert.equal(teacherProgress.status, 200);
  assert.equal((await teacherProgress.json())[0].studentName, student.name);
  const otherTeacherProgress = await request(`/api/users/exam/${northExam.examId}/progress`, {
    cookie: otherTeacherCookie,
  });
  assert.equal(otherTeacherProgress.status, 404);
  const secondNorthExam = await Exam.create({
    examName: "North section B exam",
    totalQuestions: 1,
    duration: 30,
    liveDate: new Date(),
    deadDate: new Date(Date.now() + 60_000),
    universityId: firstUniversity._id,
    studentGroupIds: [secondNorthStudentGroup._id],
    createdBy: secondNorthTeacher._id,
  });
  await Result.create({
    examId: secondNorthExam.examId,
    userId: secondNorthStudent._id,
    universityId: firstUniversity._id,
    totalMarks: 1,
    percentage: 80,
    submittedAt: new Date(),
  });
  await CheatingLog.create({
    examId: secondNorthExam.examId,
    studentId: secondNorthStudent._id,
    universityId: firstUniversity._id,
    email: secondNorthStudent.email,
    username: secondNorthStudent.name,
    testId: "north-section-b-test",
  });
  await EvidenceFile.create({
    fileId: new mongoose.Types.ObjectId().toString(),
    examId: secondNorthExam.examId,
    testId: "north-section-b-test",
    studentId: secondNorthStudent._id,
    universityId: firstUniversity._id,
    kind: "screenshot",
    evidenceType: "tabSwitch",
    filename: "north-section-b.jpg",
    contentType: "image/jpeg",
  });
  await CodingQuestion.create({
    examId: secondNorthExam.examId,
    question: "North section B coding question",
    description: "Section B only",
    teacher: secondNorthTeacher._id,
    universityId: firstUniversity._id,
  });
  const southExam = await Exam.create({
    examName: "South exam",
    totalQuestions: 1,
    duration: 30,
    liveDate: new Date(),
    deadDate: new Date(Date.now() + 60_000),
    universityId: secondUniversity._id,
    studentGroupIds: [southStudentGroup._id],
    createdBy: otherTeacher._id,
  });
  const southStudent = await User.create({
    name: "South Student",
    email: "south-student@example.com",
    password: "student-password-123",
    role: "student",
    studentId: "SOUTH-001",
    universityId: secondUniversity._id,
  });
  const southResult = await Result.create({
    examId: southExam.examId,
    userId: southStudent._id,
    universityId: secondUniversity._id,
    totalMarks: 1,
    percentage: 90,
  });
  await CheatingLog.create({
    examId: southExam.examId,
    studentId: southStudent._id,
    universityId: secondUniversity._id,
    email: southStudent.email,
    username: southStudent.name,
  });
  await EvidenceFile.create({
    fileId: new mongoose.Types.ObjectId().toString(),
    examId: southExam.examId,
    testId: "south-test",
    studentId: southStudent._id,
    universityId: secondUniversity._id,
    kind: "screenshot",
    evidenceType: "tabSwitch",
    filename: "capture.jpg",
    contentType: "image/jpeg",
  });
  await CodingQuestion.create({
    examId: southExam.examId,
    question: "South question",
    description: "South description",
    teacher: otherTeacher._id,
    universityId: secondUniversity._id,
  });

  const createGroupedExam = await request("/api/users/exam", {
    method: "POST",
    cookie: teacherCookie,
    body: {
      examName: "Created North exam",
      examType: "mcq",
      totalQuestions: 1,
      duration: 30,
      liveDate: new Date(Date.now() + 60 * 60_000).toISOString(),
      deadDate: new Date(Date.now() + 2 * 60 * 60_000).toISOString(),
      studentGroupIds: [northStudentGroup._id],
      mcqQuestions: [{
        question: "First question",
        ansmarks: 1,
        options: [
          { optionText: "Correct", isCorrect: true },
          { optionText: "Wrong", isCorrect: false },
        ],
      }],
    },
  });
  assert.equal(createGroupedExam.status, 201);
  const createdExam = await createGroupedExam.json();
  assert.deepEqual(createdExam.studentGroupIds, [northStudentGroup._id.toString()]);
  const firstQuestion = await Question.findOne({ examId: createdExam.examId });
  assert.ok(firstQuestion);

  const addQuestion = await request("/api/users/exam/questions", {
    method: "POST",
    cookie: teacherCookie,
    body: {
      examId: createdExam.examId,
      question: "Second question",
      ansmarks: 1,
      options: [
        { optionText: "Correct", isCorrect: true },
        { optionText: "Wrong", isCorrect: false },
      ],
    },
  });
  assert.equal(addQuestion.status, 201);
  assert.equal((await Exam.findOne({ examId: createdExam.examId })).totalQuestions, 2);
  const updateQuestion = await request(`/api/users/exam/questions/${firstQuestion._id}`, {
    method: "PUT",
    cookie: teacherCookie,
    body: {
      examId: createdExam.examId,
      question: "Updated first question",
      ansmarks: 1,
      options: [
        { optionText: "Correct", isCorrect: true },
        { optionText: "Wrong", isCorrect: false },
      ],
    },
  });
  assert.equal(updateQuestion.status, 200);
  assert.equal((await updateQuestion.json()).question, "Updated first question");
  assert.equal(
    (await request(`/api/users/exam/questions/${createdExam.examId}`, { cookie: teacherCookie })).status,
    200,
  );
  assert.equal(
    (await request(`/api/users/exam/questions/${createdExam.examId}`, { cookie: otherTeacherCookie })).status,
    404,
  );

  const northExamsResponse = await request("/api/users/exam", { cookie: teacherCookie });
  assert.equal(northExamsResponse.status, 200);
  const northExams = await northExamsResponse.json();
  assert.deepEqual(northExams.map((exam) => exam.examName), ["Created North exam", "North exam"]);
  const secondNorthTeacherCookie = `jwt=${jwt.sign({ userId: secondNorthTeacher._id }, process.env.JWT_SECRET)}`;
  const secondNorthExamsResponse = await request("/api/users/exam", {
    cookie: secondNorthTeacherCookie,
  });
  assert.deepEqual(
    (await secondNorthExamsResponse.json()).map((exam) => exam.examName),
    ["North section B exam"],
  );
  assert.equal(
    (await request(`/api/users/results/exam/${secondNorthExam.examId}`, { cookie: teacherCookie })).status,
    404,
  );
  assert.equal(
    (await request(`/api/users/cheatingLogs/${secondNorthExam.examId}`, { cookie: teacherCookie })).status,
    404,
  );
  assert.equal(
    (await request(
      `/api/users/cheatingLogs/evidence/${secondNorthExam.examId}/north-section-b-test`,
      { cookie: teacherCookie },
    )).status,
    404,
  );
  assert.equal(
    (await request(`/api/coding/questions/exam/${secondNorthExam.examId}`, { cookie: teacherCookie })).status,
    404,
  );
  assert.deepEqual(
    (await (await request("/api/users/results/all", { cookie: teacherCookie })).json()).data,
    [],
  );
  assert.deepEqual(
    (await (await request("/api/users/results/all", { cookie: secondNorthTeacherCookie })).json()).data.map(
      (result) => result.examName,
    ),
    ["North section B exam"],
  );
  const secondNorthStudentCookie = `jwt=${jwt.sign(
    { userId: secondNorthStudent._id },
    process.env.JWT_SECRET,
  )}`;
  const scheduledReleaseAt = new Date(Date.now() + 60_000).toISOString();
  const scheduledPublish = await request(
    `/api/users/results/exam/${secondNorthExam.examId}/publish`,
    {
      method: "POST",
      cookie: secondNorthTeacherCookie,
      body: { releaseAt: scheduledReleaseAt },
    },
  );
  assert.equal(scheduledPublish.status, 200);
  assert.equal((await scheduledPublish.json()).publishedCount, 1);
  const hiddenScheduledResult = await request("/api/users/results/user", {
    cookie: secondNorthStudentCookie,
  });
  assert.deepEqual((await hiddenScheduledResult.json()).data, []);
  const resultNoticeResponse = await request("/api/notifications", {
    cookie: secondNorthStudentCookie,
  });
  const resultNotices = await resultNoticeResponse.json();
  assert.ok(resultNotices.some((notice) => notice.type === "result_published"));
  const readAllResponse = await request("/api/notifications/read-all", {
    method: "PUT",
    cookie: secondNorthStudentCookie,
  });
  assert.equal(readAllResponse.status, 200);
  const readNotifications = await (await request("/api/notifications", {
    cookie: secondNorthStudentCookie,
  })).json();
  assert.ok(readNotifications.every((notice) => notice.readAt));
  const immediatePublish = await request(
    `/api/users/results/exam/${secondNorthExam.examId}/publish`,
    { method: "POST", cookie: secondNorthTeacherCookie, body: {} },
  );
  assert.equal(immediatePublish.status, 200);
  const visibleResultResponse = await request("/api/users/results/user", {
    cookie: secondNorthStudentCookie,
  });
  assert.equal((await visibleResultResponse.json()).data.length, 1);
  const studentExamsResponse = await request("/api/users/exam", { cookie: studentCookie });
  assert.equal(studentExamsResponse.status, 200);
  assert.deepEqual((await studentExamsResponse.json()).map((exam) => exam.examName), [
    "Created North exam",
    "North exam",
  ]);
  const studentQuestionsResponse = await request(
    `/api/users/exam/questions/${createdExam.examId}`,
    { cookie: studentCookie },
  );
  assert.equal(studentQuestionsResponse.status, 200);
  const studentQuestions = await studentQuestionsResponse.json();
  assert.equal("isCorrect" in studentQuestions[0].options[0], false);

  const crossUniversityQuestions = await request(
    `/api/users/exam/questions/${southExam.examId}`,
    { cookie: teacherCookie },
  );
  assert.equal(crossUniversityQuestions.status, 404);
  assert.equal(
    (await request(`/api/users/results/exam/${southExam.examId}`, { cookie: teacherCookie })).status,
    404,
  );
  assert.equal(
    (await request("/api/users/results/all", { cookie: teacherCookie })).status,
    200,
  );
  assert.deepEqual(
    (await (await request("/api/users/results/all", { cookie: teacherCookie })).json()).data,
    [],
  );
  assert.equal(
    (
      await request(`/api/users/results/${southResult._id}/toggle-visibility`, {
        method: "PUT",
        cookie: teacherCookie,
      })
    ).status,
    404,
  );
  assert.equal(
    (await request(`/api/users/cheatingLogs/${southExam.examId}`, { cookie: teacherCookie })).status,
    404,
  );
  assert.equal(
    (
      await request(`/api/users/cheatingLogs/evidence/${southExam.examId}/south-test`, {
        cookie: teacherCookie,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(`/api/coding/questions/exam/${southExam.examId}`, {
        cookie: teacherCookie,
      })
    ).status,
    404,
  );

  const southExamsResponse = await request("/api/users/exam", { cookie: otherTeacherCookie });
  assert.equal(southExamsResponse.status, 200);
  const southExams = await southExamsResponse.json();
  assert.deepEqual(southExams.map((exam) => exam.examName), ["South exam"]);

  const globalTeacherList = await request("/api/admin/users?role=teacher", {
    cookie: adminCookie,
  });
  assert.equal(globalTeacherList.status, 200);
  const teachers = await globalTeacherList.json();
  assert.equal(teachers.length, 3);
  assert.ok(teachers.every((user) => !("password" in user) && !("faceDescriptor" in user)));
  const allResults = await request("/api/users/results/all", { cookie: adminCookie });
  assert.equal(allResults.status, 200);
  assert.deepEqual(
    (await allResults.json()).data.map((result) => result.examName).sort(),
    ["North section B exam", "South exam"],
  );
  const pendingStudentLogin = await request("/api/users/auth", {
    method: "POST",
    body: { identifier: student.email, password: "student-password-123" },
  });
  assert.equal(pendingStudentLogin.status, 200);

  const legacyExam = await Exam.create({
    examName: "Legacy exam",
    totalQuestions: 1,
    duration: 30,
    liveDate: new Date(),
    deadDate: new Date(Date.now() + 60_000),
  });
  const legacyResult = await Result.create({
    examId: legacyExam.examId,
    userId: student._id,
    answers: { question1: "private student answer" },
    totalMarks: 1,
    percentage: 80,
  });
  await CheatingLog.create({
    examId: legacyExam.examId,
    studentId: student._id,
    email: student.email,
    username: student.name,
    testId: "legacy-test",
    screenshots: [{ url: "https://example.com/private.jpg", type: "tabSwitch" }],
  });
  const resultLogsResponse = await request("/api/admin/activity/logs?type=results", {
    cookie: adminCookie,
  });
  assert.equal(resultLogsResponse.status, 200);
  const resultLogs = await resultLogsResponse.json();
  assert.ok(resultLogs.records.some((entry) => entry.examId === legacyExam.examId));
  assert.ok(resultLogs.records.every((entry) => !("answers" in entry) && !("theoryAnswer" in entry)));
  const monitoringLogsResponse = await request("/api/admin/activity/logs?type=monitoring", {
    cookie: adminCookie,
  });
  assert.equal(monitoringLogsResponse.status, 200);
  const monitoringLogs = await monitoringLogsResponse.json();
  assert.ok(monitoringLogs.records.every((entry) => !("screenshots" in entry) && !("email" in entry)));
  const forbiddenActivityLogs = await request("/api/admin/activity/logs?type=activity", {
    cookie: teacherCookie,
  });
  assert.equal(forbiddenActivityLogs.status, 403);
  await EvidenceFile.create({
    fileId: new mongoose.Types.ObjectId().toString(),
    examId: legacyExam.examId,
    testId: "legacy-test",
    studentId: student._id,
    kind: "screenshot",
    evidenceType: "tabSwitch",
    filename: "legacy-capture.jpg",
    contentType: "image/jpeg",
  });
  await CodingQuestion.create({
    examId: legacyExam.examId,
    question: "Legacy question",
    description: "Legacy description",
    teacher: teacher._id,
  });

  const legacyListResponse = await request("/api/admin/legacy-exams", { cookie: adminCookie });
  assert.equal(legacyListResponse.status, 200);
  assert.deepEqual((await legacyListResponse.json()).map((exam) => exam._id), [legacyExam._id.toString()]);

  const assignLegacyExamResponse = await request(
    `/api/admin/legacy-exams/${legacyExam._id}/university`,
    {
      method: "PUT",
      cookie: adminCookie,
      body: {
        universityId: firstUniversity._id,
        studentGroupIds: [northStudentGroup._id],
      },
    },
  );
  assert.equal(assignLegacyExamResponse.status, 200);
  assert.equal((await assignLegacyExamResponse.json()).universityId, firstUniversity._id);
  assert.deepEqual(
    (await Exam.findById(legacyExam._id)).studentGroupIds.map((id) => id.toString()),
    [northStudentGroup._id.toString()],
  );
  assert.equal((await Exam.findById(legacyExam._id)).universityId.toString(), firstUniversity._id);
  assert.equal((await Result.findById(legacyResult._id)).universityId.toString(), firstUniversity._id);
  assert.equal(
    (await CheatingLog.findOne({ examId: legacyExam.examId })).universityId.toString(),
    firstUniversity._id,
  );
  assert.equal(
    (await EvidenceFile.findOne({ examId: legacyExam.examId })).universityId.toString(),
    firstUniversity._id,
  );
  assert.equal(
    (await CodingQuestion.findOne({ examId: legacyExam.examId })).universityId.toString(),
    firstUniversity._id,
  );
  assert.deepEqual(
    (await (await request("/api/admin/legacy-exams", { cookie: adminCookie })).json()),
    [],
  );
  assert.notEqual(northExam.examId, southExam.examId);
});
