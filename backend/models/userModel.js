import mongoose from "mongoose";
import bcrypt from "bcryptjs";
const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      require: true,
    },

    email: {
      type: String,
      require: true,
      unique: true,
    },
    phoneNumber: {
      type: String,
      trim: true,
      default: undefined,
      unique: true,
      sparse: true,
    },

    password: {
      type: String,
      require: true,
    },
    role: {
      type: String,
      required: true,
      enum: ["student", "teacher", "admin"],
    },
    bootstrapAdmin: {
      type: Boolean,
      default: false,
      select: false,
    },
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "University",
      default: null,
      index: true,
    },
    activeStudentGroupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentGroup",
      default: null,
      index: true,
    },
    studentId: {
      type: String,
      default: "",
    },
    teacherId: {
      type: String,
      default: undefined,
    },
    profilePic: {
      type: String,
      default: "",
    },
    // Face recognition enrollment: URL of the enrolled selfie and the 128-dim
    // FaceRecognitionNet descriptor used to verify the exam taker's identity.
    facePhotoUrl: {
      type: String,
      default: "",
    },
    faceDescriptor: {
      type: [Number],
      default: [],
    },
    faceReviewPhoto: {
      type: String,
      default: undefined,
      select: false,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "active", "blocked"],
      default: "active",
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);
userSchema.index(
  { bootstrapAdmin: 1 },
  { unique: true, partialFilterExpression: { bootstrapAdmin: true } }
);
userSchema.index(
  { teacherId: 1 },
  { unique: true, partialFilterExpression: { teacherId: { $type: "string" } } }
);
// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  // this contain User Oject
  return await bcrypt.compare(enteredPassword, this.password);
};

// Encrypt password using bcrypt
userSchema.pre("save", async function () {
  // if this user obj is not modified mode next
  // else if user obj is create or modified like during update then hash password
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

const User = mongoose.model("User", userSchema);

export default User;
