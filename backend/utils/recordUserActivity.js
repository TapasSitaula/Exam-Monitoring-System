import UserActivity from "../models/userActivityModel.js";

const recordUserActivity = (user, action, summary, details = {}) => {
  if (!["student", "teacher"].includes(user?.role)) return Promise.resolve(null);
  return UserActivity.create({
    actorId: user._id,
    actorName: user.name,
    actorRole: user.role,
    action,
    summary,
    universityId: details.universityId || user.universityId || null,
    examId: details.examId || "",
    sectionId: details.sectionId || null,
  });
};

export default recordUserActivity;
