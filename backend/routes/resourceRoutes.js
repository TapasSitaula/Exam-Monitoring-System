import express from "express";
import multer from "multer";
import os from "os";
import { protect } from "../middleware/authMiddleware.js";
import {
  createResource,
  deleteResource,
  downloadResource,
  getResources,
} from "../controllers/resourceController.js";

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const allowedTypes = new Set([
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/plain",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error("Upload a PDF, Office document, text file, or PNG/JPEG/WebP image.");
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  },
});

const resourceRoutes = express.Router();

resourceRoutes.use(protect);
resourceRoutes.get("/", getResources);
resourceRoutes.post("/", upload.single("file"), createResource);
resourceRoutes.get("/:id/file", downloadResource);
resourceRoutes.delete("/:id", deleteResource);

export default resourceRoutes;
