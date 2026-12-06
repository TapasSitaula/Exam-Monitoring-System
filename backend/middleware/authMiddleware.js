import jwt from "jsonwebtoken";
import asyncHandler from "express-async-handler";
import User from "../models/userModel.js";
import University from "../models/universityModel.js";

const getAuthenticatedUser = async (req, res) => {
  const token = req.cookies?.jwt;
  if (token) {
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      res.status(401);
      throw new Error("Not Authorized, invalid token.");
    }
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      res.status(401);
      throw new Error("Not Authorized, user not found.");
    }
    return user;
  }
  res.status(401);
  throw new Error("Not Authorized, no token.");
};

const assertNotBlocked = (user, res) => {
  if (user.status === "blocked") {
    res.cookie("jwt", "", {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      expires: new Date(0),
    });
    res.status(403);
    throw new Error("Your account has been blocked.");
  }
};

const assertActiveUniversity = async (user, res) => {
  if (
    user.role !== "admin" &&
    user.universityId &&
    !(await University.exists({ _id: user.universityId, isActive: true }))
  ) {
    res.status(403);
    throw new Error("Your university is inactive. Contact an administrator.");
  }
};

const protect = asyncHandler(async (req, res, next) => {
  req.user = await getAuthenticatedUser(req, res);
  assertNotBlocked(req.user, res);
  if (req.user.status === "pending") {
    res.cookie("jwt", "", {
      httpOnly: true,
      secure: true,
      sameSite: "None",
      expires: new Date(0),
    });
    res.status(403);
    throw new Error("Your account is pending approval.");
  }
  if (req.user.role !== "admin" && !req.user.universityId) {
    res.status(403);
    throw new Error("Join your university or student group to access this section.");
  }
  await assertActiveUniversity(req.user, res);
  next();
});

const protectOnboarding = asyncHandler(async (req, res, next) => {
  req.user = await getAuthenticatedUser(req, res);
  assertNotBlocked(req.user, res);
  if (req.user.status === "pending" && req.user.role !== "student") {
    res.status(403);
    throw new Error("Your account is pending administrator approval.");
  }
  await assertActiveUniversity(req.user, res);
  next();
});

// Restricts a protected route to teacher accounts only.
const requireTeacher = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not Authorized , no Token ");
  }
  if (req.user.role !== "teacher") {
    res.status(403);
    throw new Error("Not Authorized , Teacher only ");
  }
  next();
});

const requireAdmin = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not Authorized , no Token ");
  }
  if (req.user.role !== "admin") {
    res.status(403);
    throw new Error("Not Authorized , Admin only ");
  }
  next();
});

const requireTeacherOrAdmin = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not Authorized , no Token ");
  }
  if (req.user.role !== "teacher" && req.user.role !== "admin") {
    res.status(403);
    throw new Error("Not Authorized , Teacher or Admin only ");
  }
  next();
});

export { protect, protectOnboarding, requireTeacher, requireAdmin, requireTeacherOrAdmin };
