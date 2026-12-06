import test from "node:test";
import assert from "node:assert/strict";
import { normalizeIdentifier } from "../utils/userIdentity.js";

test("accepts email login identifiers across domains", () => {
  assert.deepEqual(normalizeIdentifier("  Person@Example.org "), {
    value: "person@example.org",
    channel: "email",
    field: "email",
  });
});

test("accepts phone numbers but not student or teacher IDs as login identifiers", () => {
  assert.deepEqual(normalizeIdentifier("+14155552671"), {
    value: "+14155552671",
    channel: "phone",
    field: "phoneNumber",
  });
  assert.equal(normalizeIdentifier("STUDENT-104"), null);
  assert.equal(normalizeIdentifier("TEACHER-104"), null);
});

test("validates Gmail address formatting during login", () => {
  assert.deepEqual(normalizeIdentifier("Student.Name+exam@gmail.com"), {
    value: "student.name+exam@gmail.com",
    channel: "email",
    field: "email",
  });
  assert.equal(normalizeIdentifier(".bad@gmail.com"), null);
  assert.equal(normalizeIdentifier("bad..dots@gmail.com"), null);
  assert.equal(normalizeIdentifier("bad.@gmail.com"), null);
});
