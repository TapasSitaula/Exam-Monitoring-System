import { normalizeEmail, normalizePhoneNumber } from "./userIdentity.js";
import { normalizeFaceDescriptor } from "./faceVerification.js";

const editableFields = new Set(["name", "email", "phoneNumber", "studentId", "status", "password"]);
const creatableFields = new Set([
  "name",
  "email",
  "phoneNumber",
  "studentId",
  "password",
  "faceDescriptor",
  "faceEnrollmentConsent",
]);
const validStatuses = new Set(["pending", "active", "blocked"]);

export const validateManagedAccountInput = (input, { partial = false } = {}) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Account details are required." };
  }

  const allowedFields = partial ? editableFields : creatableFields;
  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    return { error: "One or more account fields cannot be changed here." };
  }

  const value = {};
  const requiredFields = partial
    ? []
    : ["name", "email", "studentId", "password", "faceDescriptor", "faceEnrollmentConsent"];
  for (const field of requiredFields) {
    if (input[field] === undefined) {
      return { error: `${field} is required.` };
    }
  }

  if (input.name !== undefined) {
    if (typeof input.name !== "string" || input.name.trim().length < 3 || input.name.trim().length > 50) {
      return { error: "Name must be between 3 and 50 characters." };
    }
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
    if (typeof input.studentId !== "string" || input.studentId.trim().length === 0 || input.studentId.trim().length > 50) {
      return { error: "Student ID is required and must be 50 characters or fewer." };
    }
    value.studentId = input.studentId.trim();
  }

  if (input.status !== undefined) {
    if (!validStatuses.has(input.status)) {
      return { error: "Status must be pending, active, or blocked." };
    }
    value.status = input.status;
  }

  if (input.password !== undefined) {
    if (typeof input.password !== "string" || input.password.length < 8 || input.password.length > 128) {
      return { error: "Password must be between 8 and 128 characters." };
    }
    value.password = input.password;
  }

  if (!partial) {
    const faceDescriptor = normalizeFaceDescriptor(input.faceDescriptor);
    if (!faceDescriptor) return { error: "Complete face enrollment before creating the account." };
    if (input.faceEnrollmentConsent !== true) {
      return { error: "Student consent is required before face enrollment." };
    }
    value.faceDescriptor = faceDescriptor;
  }

  if (partial && Object.keys(value).length === 0) {
    return { error: "Provide at least one account field to update." };
  }

  return { value };
};
