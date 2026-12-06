import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import { createReadStream, promises as fs } from "fs";
import { pipeline } from "stream/promises";
import { randomUUID } from "crypto";
import Resource from "../models/resourceModel.js";
import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import Notification from "../models/notificationModel.js";
import { canAccessStudentGroup, getAccessibleStudentGroupIds } from "../utils/groupAccess.js";

const getResourceBucket = () => {
  if (!mongoose.connection.db) {
    throw new Error("Resource storage is not connected to MongoDB.");
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "learningResources" });
};

const normalizeUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
};

const getResources = asyncHandler(async (req, res) => {
  const groupIds = await getAccessibleStudentGroupIds(req.user);
  const filter = groupIds === null ? {} : { studentGroupId: { $in: groupIds } };
  const resources = await Resource.find(filter)
    .populate("studentGroupId", "name")
    .sort({ createdAt: -1 })
    .lean();
  res.status(200).json(
    resources.map((resource) => ({
      _id: resource._id,
      title: resource.title,
      description: resource.description,
      url: resource.url,
      fileName: resource.fileName,
      fileSize: resource.fileSize,
      studentGroupId: resource.studentGroupId?._id,
      studentGroupName: resource.studentGroupId?.name || "Section",
      createdAt: resource.createdAt,
      downloadUrl: resource.fileId ? `/api/resources/${resource._id}/file` : "",
    }))
  );
});

const createResource = asyncHandler(async (req, res) => {
  if (req.user.role !== "teacher") {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    res.status(403);
    throw new Error("Only teachers can share learning resources.");
  }

  let uploadedFileId = null;
  try {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    const url = normalizeUrl(req.body?.url);
    if (title.length < 2 || title.length > 150) {
      res.status(400);
      throw new Error("Resource title must be between 2 and 150 characters.");
    }
    if (description.length > 2000) {
      res.status(400);
      throw new Error("Resource description must be 2000 characters or fewer.");
    }
    if (url === null) {
      res.status(400);
      throw new Error("Use a valid HTTP or HTTPS resource link.");
    }
    if (!url && !req.file) {
      res.status(400);
      throw new Error("Add a resource link, upload a file, or do both.");
    }
    const studentGroup = await StudentGroup.findById(req.body?.studentGroupId);
    if (!studentGroup || !(await canAccessStudentGroup(req.user, studentGroup))) {
      res.status(404);
      throw new Error("Section not found in your assignments.");
    }

    let fileFields = {};
    if (req.file) {
      const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
      const uploadStream = getResourceBucket().openUploadStream(
        `${randomUUID()}-${safeName}`,
        { contentType: req.file.mimetype }
      );
      try {
        await pipeline(createReadStream(req.file.path), uploadStream);
        uploadedFileId = uploadStream.id;
      } catch (error) {
        await getResourceBucket().delete(uploadStream.id).catch(() => {});
        throw error;
      }
      fileFields = {
        fileId: uploadStream.id.toString(),
        fileName: safeName,
        contentType: req.file.mimetype,
        fileSize: req.file.size,
      };
    }

    const resource = await Resource.create({
      title,
      description,
      url: url || "",
      ...fileFields,
      teacherGroupId: studentGroup.teacherGroupId,
      studentGroupId: studentGroup._id,
      universityId: studentGroup.universityId,
      createdBy: req.user._id,
    });
    const memberships = await StudentGroupMembership.find({
      studentGroupId: studentGroup._id,
      status: "approved",
    }).select("studentId");
    if (memberships.length > 0) {
      await Notification.insertMany(
        memberships.map(({ studentId }) => ({
          userId: studentId,
          type: "resource_shared",
          title: "New learning resource",
          message: `${req.user.name} shared "${title}" with ${studentGroup.name}.`,
          href: "/resources",
          data: { resourceId: resource._id.toString(), studentGroupId: studentGroup._id.toString() },
        }))
      );
    }
    res.status(201).json({
      _id: resource._id,
      title: resource.title,
      description: resource.description,
      url: resource.url,
      fileName: resource.fileName,
      studentGroupId: studentGroup._id,
      studentGroupName: studentGroup.name,
      createdAt: resource.createdAt,
      downloadUrl: resource.fileId ? `/api/resources/${resource._id}/file` : "",
    });
  } catch (error) {
    if (uploadedFileId) await getResourceBucket().delete(uploadedFileId).catch(() => {});
    throw error;
  } finally {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
  }
});

const downloadResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id).lean();
  if (!resource) {
    res.status(404);
    throw new Error("Resource not found.");
  }
  const studentGroup = await StudentGroup.findById(resource.studentGroupId);
  if (!studentGroup || !(await canAccessStudentGroup(req.user, studentGroup))) {
    res.status(404);
    throw new Error("Resource not found.");
  }
  if (!resource.fileId) {
    res.status(404);
    throw new Error("This resource has no uploaded file.");
  }
  const fileId = new mongoose.Types.ObjectId(resource.fileId);
  const bucket = getResourceBucket();
  const files = await bucket.find({ _id: fileId }).toArray();
  if (files.length === 0) {
    res.status(404);
    throw new Error("Resource file not found.");
  }
  const safeName = (resource.fileName || "resource").replace(/["\r\n]/g, "_");
  res.setHeader("Content-Type", resource.contentType || "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  await pipeline(bucket.openDownloadStream(fileId), res);
});

const deleteResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) {
    res.status(404);
    throw new Error("Resource not found.");
  }
  const studentGroup = await StudentGroup.findById(resource.studentGroupId);
  if (
    req.user.role !== "admin" &&
    (req.user.role !== "teacher" ||
      !studentGroup ||
      !(await canAccessStudentGroup(req.user, studentGroup)))
  ) {
    res.status(404);
    throw new Error("Resource not found.");
  }
  if (resource.fileId) {
    await getResourceBucket().delete(new mongoose.Types.ObjectId(resource.fileId)).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
  await resource.deleteOne();
  res.status(200).json({ message: "Resource deleted." });
});

export { getResources, createResource, downloadResource, deleteResource };
