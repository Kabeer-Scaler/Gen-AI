import mongoose from "mongoose";

export const RUBRIC_MODES = ["conceptual", "coding"];

const practiceSetSchema = new mongoose.Schema(
  {
    profileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InterviewProfile",
      required: true,
      index: true,
    },
    questionCount: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    rubricMode: {
      type: String,
      enum: RUBRIC_MODES,
      default: "conceptual",
    },
    questionsText: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const PracticeSet =
  mongoose.models.PracticeSet ||
  mongoose.model("PracticeSet", practiceSetSchema);
