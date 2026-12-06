import test from "node:test";
import assert from "node:assert/strict";
import { calculateExamFairness, POINTS_PER_VIOLATION } from "../utils/examFairness.js";

test("deducts five fairness points for each recorded violation", () => {
  const result = calculateExamFairness({ cellPhoneCount: 1, tabSwitchCount: 1 }, 100);

  assert.equal(POINTS_PER_VIOLATION, 5);
  assert.equal(result.fairScore, 90);
  assert.equal(result.violationCount, 2);
  assert.equal(result.fairnessBreakdown[0].pointsLost, 5);
});

test("keeps a score of 60 passing and fails below the threshold", () => {
  assert.equal(calculateExamFairness({ noFaceCount: 8 }, 100).fairnessPassed, true);

  const failed = calculateExamFairness({ noFaceCount: 9 }, 100);
  assert.equal(failed.fairScore, 55);
  assert.equal(failed.fairnessPassed, false);
  assert.match(failed.failureReason, /5 points each/);
});
