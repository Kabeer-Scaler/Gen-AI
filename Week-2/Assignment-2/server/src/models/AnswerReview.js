import mongoose from "mongoose";
import { RUBRIC_MODES } from "./PracticeSet.js";

const answerReviewSchema = new mongoose.Schema(
  {
    profileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InterviewProfile",
      required: true,
      index: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
    },
    rubricMode: {
      type: String,
      enum: RUBRIC_MODES,
      default: "conceptual",
    },
    feedback: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AnswerReview =
  mongoose.models.AnswerReview ||
  mongoose.model("AnswerReview", answerReviewSchema);
