export const universityFilterFor = (user) =>
  user.role === "admin" ? {} : { universityId: user.universityId || null };

export const belongsToUniversity = (user, universityId) =>
  user.role === "admin" ||
  (user.universityId?.toString() || "") === (universityId?.toString() || "");
