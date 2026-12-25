import mongoose from "mongoose";

export const MAX_PLAN_LENGTH = 50000;

const studyPlanSchema = new mongoose.Schema(
  {
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyGoal",
      required: true,
      index: true,
    },
    generatedPlan: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_PLAN_LENGTH,
    },
    source: {
      type: String,
      enum: ["ai", "manual"],
      default: "ai",
      required: true,
    },
    days: {
      type: Number,
      min: 1,
      max: 30,
    },
    availableHours: {
      type: Number,
      min: 0.25,
    },
    goalVersion: {
      type: String,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
  },
  { timestamps: true }
);

export const StudyPlan =
  mongoose.models.StudyPlan || mongoose.model("StudyPlan", studyPlanSchema);
