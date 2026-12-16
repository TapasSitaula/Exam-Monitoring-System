import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../models/userModel.js";
import University from "../models/universityModel.js";
import Exam from "../models/examModel.js";
import Question from "../models/quesModel.js";
import Result from "../models/resultModel.js";
import CheatingLog from "../models/cheatingLogModel.js";
import EvidenceFile from "../models/evidenceFileModel.js";
import CodingQuestion from "../models/codingQuestionModel.js";
import ExamProgress from "../models/examProgressModel.js";
import ProfileFeedback from "../models/profileFeedbackModel.js";
import UserActivity from "../models/userActivityModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";
import ensureTeacherGroupMembershipIndexes from "../utils/ensureTeacherGroupMembershipIndexes.js";

dotenv.config({ path: "backend\\.env" });

const databaseName = "exammonitor";
const models = [
  User,
  University,
  Exam,
  Question,
  Result,
  CheatingLog,
  EvidenceFile,
  CodingQuestion,
  ExamProgress,
  ProfileFeedback,
  UserActivity,
  TeacherGroupMembership,
];

const run = async () => {
  const uri = process.env.MONGO_URL;
  if (!uri || process.env.USE_IN_MEMORY_DB === "true") {
    throw new Error("Set MONGO_URL and USE_IN_MEMORY_DB=false in backend/.env first.");
  }

  let parsedUri;
  try {
    parsedUri = new URL(uri);
  } catch {
    throw new Error("MONGO_URL is invalid. The connection value was not displayed.");
  }

  const uriDatabase = decodeURIComponent(parsedUri.pathname.replace(/^\/+/, "").split("/")[0] || "");
  if (
    !parsedUri.hostname.toLowerCase().endsWith(".mongodb.net") ||
    uriDatabase !== databaseName
  ) {
    throw new Error("MONGO_URL must target the Atlas database named exammonitor.");
  }

  await mongoose.connect(uri, {
    autoIndex: false,
    serverSelectionTimeoutMS: 15000,
  });
  await ensureTeacherGroupMembershipIndexes();

  const createdCollections = [];
  const ensuredIndexes = [];
  for (const model of models) {
    const collectionName = model.collection.collectionName;
    const exists = await mongoose.connection.db
      .listCollections({ name: collectionName }, { nameOnly: true })
      .hasNext();
    if (!exists) {
      await model.createCollection();
      createdCollections.push(collectionName);
    }

    await model.createIndexes();
    ensuredIndexes.push({
      collection: collectionName,
      indexes: model.schema.indexes().map(([keys]) => keys),
    });
  }

  console.log(
    JSON.stringify(
      {
        database: databaseName,
        createdCollections,
        ensuredIndexes,
        documentsInserted: 0,
        destructiveOperations: 0,
      },
      null,
      2,
    ),
  );
};

try {
  await run();
} finally {
  await mongoose.disconnect().catch(() => {});
}
