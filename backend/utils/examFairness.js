export const FAIR_STARTING_SCORE = 100;
export const FAIR_PASSING_SCORE = 60;
export const POINTS_PER_VIOLATION = 5;

const VIOLATION_RULES = [
  { key: "noFaceCount", rule: "Face not visible" },
  { key: "multipleFaceCount", rule: "Multiple faces detected" },
  { key: "cellPhoneCount", rule: "Cell phone detected" },
  { key: "prohibitedObjectCount", rule: "Prohibited object detected" },
  { key: "faceMismatchCount", rule: "Face does not match enrollment" },
  { key: "tabSwitchCount", rule: "Exam tab/window left" },
];

export const calculateExamFairness = (log = {}, percentage = 0) => {
  const violations = VIOLATION_RULES.map(({ key, rule }) => {
    const count = Math.max(0, Math.floor(Number(log[key]) || 0));
    return {
      key,
      rule,
      count,
      pointsLost: count * POINTS_PER_VIOLATION,
    };
  }).filter((violation) => violation.count > 0);

  const violationCount = violations.reduce((sum, violation) => sum + violation.count, 0);
  const fairScore = Math.max(0, FAIR_STARTING_SCORE - violationCount * POINTS_PER_VIOLATION);
  const fairnessPassed = fairScore >= FAIR_PASSING_SCORE;
  const academicPassed = Number(percentage) >= 40;
  const examStatus = fairnessPassed && academicPassed ? "passed" : "failed";
  const violationSummary = violations.length
    ? violations.map((violation) => `${violation.rule} (${violation.count}x)`).join(", ")
    : "No rule violations were recorded.";
  const failureReason = !fairnessPassed
    ? `Fairness rule violations cost 5 points each. ${violationSummary}. Your fair score is ${fairScore}/100, which is below the required ${FAIR_PASSING_SCORE}-point minimum.`
    : !academicPassed
      ? `Your academic score is ${percentage}% and did not reach the required 40%.`
      : "";

  return {
    fairScore,
    violationCount,
    fairnessPassed,
    examStatus,
    failureReason,
    fairnessBreakdown: violations,
  };
};