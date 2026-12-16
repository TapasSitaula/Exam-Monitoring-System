import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import User from "../models/userModel.js";
import University from "../models/universityModel.js";
import { hashUniversityCode } from "../utils/universityCode.js";
import ensureTeacherGroupMembershipIndexes from "../utils/ensureTeacherGroupMembershipIndexes.js";
import TeacherGroup from "../models/teacherGroupModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import userRoutes from "../routes/userRoutes.js";
import { errorHandler, notFound } from "../middleware/errorMiddleware.js";

process.env.JWT_SECRET = "managed-account-route-test-secret";

let memoryServer;
let server;
let baseUrl;
let teacherCookie;
let studentCookie;
let unassignedTeacherCookie;
let otherUniversityStudent;
let assignedStudentGroup;

before(async () => {
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri());
  await ensureTeacherGroupMembershipIndexes();

  const teacher = await User.create({
    name: "Test Teacher",
    email: "teacher@example.com",
    password: "teacher-pass-123",
    role: "teacher",
  });
  const student = await User.create({
    name: "Test Student",
    email: "student@example.com",
    password: "student-pass-123",
    role: "student",
    studentId: "ST-001",
  });
  const unassignedTeacher = await User.create({
    name: "Unassigned Teacher",
    email: "unassigned-teacher@example.com",
    password: "teacher-pass-123",
    role: "teacher",
  });
  const university = await University.create({
    name: "Test University",
    codeHash: hashUniversityCode("TEST-UNIVERSITY"),
    codeHint: "SITY",
    createdBy: teacher._id,
  });
  const otherUniversity = await University.create({
    name: "Other University",
    codeHash: hashUniversityCode("OTHER-UNIVERSITY"),
    codeHint: "SITY",
    createdBy: teacher._id,
  });
  teacher.universityId = university._id;
  await teacher.save();
  student.universityId = university._id;
  await student.save();
  otherUniversityStudent = await User.create({
    name: "Other University Student",
    email: "other-student@example.com",
    password: "student-pass-123",
    role: "student",
    studentId: "ST-OTHER",
    universityId: otherUniversity._id,
  });
  const teacherGroup = await TeacherGroup.create({
    name: "Managed Test Teachers",
    universityId: university._id,
    createdBy: teacher._id,
  });
  await TeacherGroupMembership.create({
    teacherId: teacher._id,
    teacherGroupId: teacherGroup._id,
    universityId: university._id,
    inviteCodeHash: hashUniversityCode("USED-TEST-INVITATION"),
    codeHint: "TION",
    status: "active",
    invitedBy: teacher._id,
    acceptedAt: new Date(),
  });
  assignedStudentGroup = await StudentGroup.create({
    name: "Managed Test Section",
    teacherGroupId: teacherGroup._id,
    universityId: university._id,
    createdBy: teacher._id,
    joinCodeHash: hashUniversityCode("TEST-STUDENT-SECTION"),
    codeHint: "TION",
  });
  await StudentGroupMembership.create({
    studentId: student._id,
    studentGroupId: assignedStudentGroup._id,
    status: "approved",
  });

  teacherCookie = `jwt=${jwt.sign({ userId: teacher._id }, process.env.JWT_SECRET)}`;
  studentCookie = `jwt=${jwt.sign({ userId: student._id }, process.env.JWT_SECRET)}`;
  unassignedTeacherCookie = `jwt=${jwt.sign(
    { userId: unassignedTeacher._id },
    process.env.JWT_SECRET,
  )}`;

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/users", userRoutes);
  app.use(notFound);
  app.use(errorHandler);
  server = await new Promise((resolve) => {
    const listener = app.listen(0, () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/users/accounts`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
});

test("requires a teacher and scopes account creation and listing to assigned sections", async () => {
  const unauthorized = await fetch(baseUrl);
  assert.equal(unauthorized.status, 401);

  const forbidden = await fetch(baseUrl, { headers: { Cookie: studentCookie } });
  assert.equal(forbidden.status, 403);

  const missingConsent = await fetch(baseUrl, {
    method: "POST",
    headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Managed Student",
      email: "managed@example.com",
      studentId: "ST-002",
      password: "managed-password-123",
      faceDescriptor: Array(128).fill(0.1),
      faceEnrollmentConsent: false,
      studentGroupId: assignedStudentGroup._id,
    }),
  });
  assert.equal(missingConsent.status, 400);

  const createdResponse = await fetch(baseUrl, {
    method: "POST",
    headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "  Managed Student ",
      email: " MANAGED@example.com ",
      studentId: " ST-002 ",
      password: "managed-password-123",
      phoneNumber: "",
      faceDescriptor: Array(128).fill(0.1),
      faceEnrollmentConsent: true,
      studentGroupId: assignedStudentGroup._id,
    }),
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(created.name, "Managed Student");
  assert.equal(created.email, "managed@example.com");
  assert.equal(created.status, "pending");
  assert.equal(created.hasFaceData, true);
  assert.equal("password" in created, false);
  assert.equal("faceDescriptor" in created, false);

  const stored = await User.findById(created._id);
  assert.notEqual(stored.password, "managed-password-123");

  const listResponse = await fetch(baseUrl, { headers: { Cookie: teacherCookie } });
  assert.equal(listResponse.status, 200);
  const listed = await listResponse.json();
  assert.ok(listed.some((account) => account._id === created._id));
  assert.ok(listed.every((account) => account._id !== otherUniversityStudent._id.toString()));
  assert.ok(
    listed.every(
      (account) =>
        !("password" in account) &&
        !("faceDescriptor" in account) &&
        typeof account.hasFaceData === "boolean",
    ),
  );

  const updateResponse = await fetch(`${baseUrl}/${created._id}`, {
    method: "PUT",
    headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "active", password: "changed-password-123" }),
  });
  assert.equal(updateResponse.status, 403);
  const updated = await User.findById(created._id);
  assert.notEqual(updated.password, "changed-password-123");
  assert.equal(await updated.matchPassword("managed-password-123"), true);

  const deleteResponse = await fetch(`${baseUrl}/${created._id}`, {
    method: "DELETE",
    headers: { Cookie: teacherCookie },
  });
  assert.equal(deleteResponse.status, 403);
  assert.ok(await User.findById(created._id));
});

test("teachers cannot edit or delete students from another university", async () => {
  const updateResponse = await fetch(`${baseUrl}/${otherUniversityStudent._id}`, {
    method: "PUT",
    headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Changed Name" }),
  });
  assert.equal(updateResponse.status, 404);

  const deleteResponse = await fetch(`${baseUrl}/${otherUniversityStudent._id}`, {
    method: "DELETE",
    headers: { Cookie: teacherCookie },
  });
  assert.equal(deleteResponse.status, 404);
  assert.ok(await User.findById(otherUniversityStudent._id));
});

test("unassigned legacy accounts cannot access protected university data", async () => {
  const response = await fetch(baseUrl, {
    headers: { Cookie: unassignedTeacherCookie },
  });
  assert.equal(response.status, 403);
});
