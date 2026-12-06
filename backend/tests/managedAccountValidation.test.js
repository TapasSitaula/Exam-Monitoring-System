import test from "node:test";
import assert from "node:assert/strict";
import { validateManagedAccountInput } from "../utils/managedAccountValidation.js";

test("normalizes valid managed account fields and defaults are handled by the controller", () => {
  const result = validateManagedAccountInput({
    name: "  Alex Doe ",
    email: "  ALEX@example.com ",
    studentId: " S-104 ",
    phoneNumber: "+1 (415) 555-2671",
    password: "passphrase123",
    faceDescriptor: Array(128).fill(0.1),
    faceEnrollmentConsent: true,
  });

  assert.equal(result.error, undefined);
  assert.deepEqual(result.value, {
    name: "Alex Doe",
    email: "alex@example.com",
    studentId: "S-104",
    phoneNumber: "+14155552671",
    password: "passphrase123",
    faceDescriptor: Array(128).fill(0.1),
  });
});

test("requires valid face enrollment and explicit consent when creating managed accounts", () => {
  const validAccount = {
    name: "Alex Doe",
    email: "alex@example.com",
    studentId: "S-104",
    password: "passphrase123",
    faceDescriptor: Array(128).fill(0.1),
    faceEnrollmentConsent: true,
  };
  assert.ok(validateManagedAccountInput({ ...validAccount, faceDescriptor: [] }).error);
  assert.match(
    validateManagedAccountInput({ ...validAccount, faceEnrollmentConsent: false }).error,
    /consent/,
  );
});

test("rejects account updates that try to change protected fields or invalid values", () => {
  assert.match(
    validateManagedAccountInput({ role: "teacher" }, { partial: true }).error,
    /cannot be changed/,
  );
  assert.match(
    validateManagedAccountInput({ status: "owner" }, { partial: true }).error,
    /Status/,
  );
  assert.match(
    validateManagedAccountInput({ password: "short" }, { partial: true }).error,
    /Password/,
  );
});
