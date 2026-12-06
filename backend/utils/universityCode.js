import { createHash } from "crypto";

export const normalizeUniversityCode = (value) => {
  if (typeof value !== "string") return "";
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{5,31}$/.test(code) ? code : "";
};

export const hashUniversityCode = (code) =>
  createHash("sha256").update(code).digest("hex");
