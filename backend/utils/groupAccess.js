import StudentGroup from "../models/studentGroupModel.js";
import StudentGroupMembership from "../models/studentGroupMembershipModel.js";
import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";

export const getAccessibleStudentGroupIds = async (user) => {
  if (user.role === "admin") return null;

  if (user.role === "teacher") {
    const memberships = await TeacherGroupMembership.find({
      teacherId: user._id,
      universityId: user.universityId,
      status: "active",
    }).select("teacherGroupId");
    const teacherGroupIds = memberships.map((membership) => membership.teacherGroupId);
    if (teacherGroupIds.length === 0) return [];
    const groups = await StudentGroup.find({
      teacherGroupId: { $in: teacherGroupIds },
      universityId: user.universityId,
      isActive: true,
    }).select("_id");
    return groups.map((group) => group._id);
  }

  if (user.role === "student") {
    if (user.activeStudentGroupId) {
      const membership = await StudentGroupMembership.findOne({
        studentId: user._id,
        studentGroupId: user.activeStudentGroupId,
        status: "approved",
      }).select("studentGroupId");
      if (!membership) return [];
      const group = await StudentGroup.findOne({
        _id: membership.studentGroupId,
        isActive: true,
      }).select("_id");
      return group ? [group._id] : [];
    }

    const membership = await StudentGroupMembership.findOne({
      studentId: user._id,
      status: "approved",
    }).select("studentGroupId").sort({ approvedAt: 1, createdAt: 1 });
    if (!membership) return [];
    const group = await StudentGroup.findOne({
      _id: membership.studentGroupId,
      isActive: true,
    }).select("_id");
    return group ? [group._id] : [];
  }

  return [];
};

export const canAccessStudentGroup = async (user, group) => {
  if (!group) return false;
  if (user.role === "admin") return true;
  if (group.isActive === false) return false;
  if (
    !user.universityId ||
    group.universityId?.toString() !== user.universityId.toString()
  ) {
    return false;
  }

  if (user.role === "teacher") {
    return Boolean(
      await TeacherGroupMembership.exists({
        teacherId: user._id,
        teacherGroupId: group.teacherGroupId,
        universityId: group.universityId,
        status: "active",
      })
    );
  }
  if (user.role === "student") {
    if (user.activeStudentGroupId) {
      return user.activeStudentGroupId.toString() === group._id.toString() &&
        Boolean(await StudentGroupMembership.exists({
          studentId: user._id,
          studentGroupId: group._id,
          status: "approved",
        }));
    }
    const primaryMembership = await StudentGroupMembership.findOne({
      studentId: user._id,
      status: "approved",
    }).select("studentGroupId").sort({ approvedAt: 1, createdAt: 1 });
    return primaryMembership?.studentGroupId.toString() === group._id.toString();
  }
  return false;
};

export const canAccessExam = async (user, exam) => {
  if (!exam) return false;
  if (user.role === "admin") return true;
  if (
    !Array.isArray(exam.studentGroupIds) ||
    exam.studentGroupIds.length === 0 ||
    exam.universityId?.toString() !== user.universityId?.toString()
  ) {
    return false;
  }
  const accessibleGroupIds = await getAccessibleStudentGroupIds(user);
  if (!accessibleGroupIds || accessibleGroupIds.length === 0) return false;
  const accessible = new Set(accessibleGroupIds.map((id) => id.toString()));
  return exam.studentGroupIds.some((id) => accessible.has(id.toString()));
};

export const canAccessExamStudent = async (user, exam, studentId) => {
  if (!exam || !studentId) return false;
  if (user.role === "admin") return true;
  if (user.role === "student") {
    return user._id.toString() === studentId.toString() && canAccessExam(user, exam);
  }
  if (user.role !== "teacher" || !(await canAccessExam(user, exam))) return false;
  const accessibleGroupIds = await getAccessibleStudentGroupIds(user);
  const selectedGroupIds = new Set(
    exam.studentGroupIds.map((id) => id.toString())
  );
  const groupIds = (accessibleGroupIds || []).filter((id) => selectedGroupIds.has(id.toString()));
  return groupIds.length > 0 && Boolean(
    await StudentGroupMembership.exists({
      studentId,
      studentGroupId: { $in: groupIds },
      status: "approved",
    })
  );
};
