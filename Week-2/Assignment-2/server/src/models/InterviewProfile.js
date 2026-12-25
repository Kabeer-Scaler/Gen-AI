import mongoose from "mongoose";

export const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];

const interviewProfileSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    experienceLevel: {
      type: String,
      enum: EXPERIENCE_LEVELS,
      required: true,
    },
    topics: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length > 0 &&
          arr.every((t) => typeof t === "string" && t.trim().length > 0),
        message: "topics must be a non-empty array of strings.",
      },
    },
  },
  { timestamps: true }
);

export const InterviewProfile =
  mongoose.models.InterviewProfile ||
  mongoose.model("InterviewProfile", interviewProfileSchema);
