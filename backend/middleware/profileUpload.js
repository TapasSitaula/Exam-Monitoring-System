import fs from "fs";
import path from "path";
import multer from "multer";
import { randomUUID } from "crypto";

export const profileUploadDirectory = path.resolve("backend", "uploads", "profiles");

const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    fs.mkdirSync(profileUploadDirectory, { recursive: true });
    callback(null, profileUploadDirectory);
  },
  filename: (_req, file, callback) => {
    callback(null, `${randomUUID()}${imageExtensions[file.mimetype] || ".img"}`);
  },
});

const profileUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!imageExtensions[file.mimetype]) {
      callback(new Error("Choose a PNG, JPEG, or WebP image."));
      return;
    }
    callback(null, true);
  },
});

export default profileUpload;
