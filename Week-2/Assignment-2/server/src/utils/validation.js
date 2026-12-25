import mongoose from "mongoose";
import { EXPERIENCE_LEVELS } from "../models/InterviewProfile.js";
import { RUBRIC_MODES } from "../models/PracticeSet.js";
import { AppError } from "./errors.js";

export function isValidObjectId(id) {
  return (
    typeof id === "string" &&
    mongoose.Types.ObjectId.isValid(id) &&
    /^[0-9a-fA-F]{24}$/.test(id)
  );
}

export function validateProfileBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { role, experienceLevel, topics } = body;

  if (typeof role !== "string" || role.trim().length === 0 || role.trim().length > 150) {
    throw new AppError(
      400,
      "role must be a non-empty string up to 150 characters.",
      "INVALID_ROLE"
    );
  }

  if (!EXPERIENCE_LEVELS.includes(experienceLevel)) {
    throw new AppError(
      400,
      `experienceLevel must be one of: ${EXPERIENCE_LEVELS.join(", ")}.`,
      "INVALID_EXPERIENCE_LEVEL"
    );
  }

  if (!Array.isArray(topics) || topics.length === 0) {
    throw new AppError(
      400,
      "topics must be a non-empty array of strings.",
      "INVALID_TOPICS"
    );
  }

  const cleanedTopics = topics
    .map((t) => (typeof t === "string" ? t.trim() : ""))
    .filter(Boolean);

  if (cleanedTopics.length === 0) {
    throw new AppError(
      400,
      "topics must contain at least one non-empty topic.",
      "INVALID_TOPICS"
    );
  }

  return {
    role: role.trim(),
    experienceLevel,
    topics: cleanedTopics,
  };
}

export function validateGenerateBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { profileId, questionCount, rubricMode = "conceptual" } = body;

  if (!isValidObjectId(profileId)) {
    throw new AppError(400, "A valid MongoDB profileId is required.", "INVALID_PROFILE_ID");
  }

  const count = Number(questionCount);
  if (!Number.isInteger(count) || count < 1 || count > 10) {
    throw new AppError(
      400,
      "questionCount must be an integer between 1 and 10.",
      "INVALID_QUESTION_COUNT"
    );
  }

  if (!RUBRIC_MODES.includes(rubricMode)) {
    throw new AppError(
      400,
      `rubricMode must be one of: ${RUBRIC_MODES.join(", ")}.`,
      "INVALID_RUBRIC_MODE"
    );
  }

  return { profileId, questionCount: count, rubricMode };
}

export function validateReviewBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { profileId, question, answer, rubricMode = "conceptual" } = body;

  if (!isValidObjectId(profileId)) {
    throw new AppError(400, "A valid MongoDB profileId is required.", "INVALID_PROFILE_ID");
  }

  if (typeof question !== "string" || question.trim().length === 0 || question.trim().length > 4000) {
    throw new AppError(
      400,
      "question must be a non-empty string up to 4000 characters.",
      "INVALID_QUESTION"
    );
  }

  if (typeof answer !== "string" || answer.trim().length === 0 || answer.trim().length > 20000) {
    throw new AppError(
      400,
      "answer must be a non-empty string up to 20000 characters.",
      "INVALID_ANSWER"
    );
  }

  if (!RUBRIC_MODES.includes(rubricMode)) {
    throw new AppError(
      400,
      `rubricMode must be one of: ${RUBRIC_MODES.join(", ")}.`,
      "INVALID_RUBRIC_MODE"
    );
  }

  return {
    profileId,
    question: question.trim(),
    answer: answer.trim(),
    rubricMode,
  };
}
