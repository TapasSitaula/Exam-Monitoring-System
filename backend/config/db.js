import mongoose from "mongoose";
import ensureTeacherGroupMembershipIndexes from "../utils/ensureTeacherGroupMembershipIndexes.js";

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URL);
    await ensureTeacherGroupMembershipIndexes();
    console.log(`MongoDB Connected:`);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
