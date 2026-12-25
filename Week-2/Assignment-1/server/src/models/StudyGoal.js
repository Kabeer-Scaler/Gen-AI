import mongoose from "mongoose";

export const PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced"];

const studyGoalSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    topics: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length > 0 &&
          arr.every((t) => typeof t === "string" && t.trim().length > 0),
        message: "At least one non-empty topic is required.",
      },
    },
    deadline: {
      type: Date,
      required: true,
    },
    hoursPerDay: {
      type: Number,
      required: true,
      min: 0.25,
      max: 24,
    },
    proficiency: {
      type: String,
      enum: PROFICIENCY_LEVELS,
      required: true,
    },
  },
  { timestamps: true }
);

export const StudyGoal =
  mongoose.models.StudyGoal || mongoose.model("StudyGoal", studyGoalSchema);
