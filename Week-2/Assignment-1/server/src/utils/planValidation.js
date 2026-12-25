import mongoose from "mongoose";
import { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";
import { PROFICIENCY_LEVELS } from "../models/StudyGoal.js";
import { AppError } from "./errors.js";

export const MS_PER_UTC_DAY = 86_400_000;
export const MAX_PLAN_DAYS = 30;

export function isValidObjectId(id) {
  return typeof id === "string" && mongoose.Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id);
}

/**
 * Normalizes a Date or ISO date string to UTC midnight timestamp (ms).
 */
export function toUtcDateMidnight(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Calculates inclusive UTC calendar days between `now` and `deadline`.
 * - Deadline today -> 1 day
 * - Deadline 4 calendar days after today -> 5 days
 * - Past deadline -> <= 0 (rejected)
 * - Over 30 days -> > 30 (rejected)
 */
export function calculateStudySchedule(deadline, hoursPerDay, now = new Date()) {
  const todayUtc = toUtcDateMidnight(now);
  const deadlineUtc = toUtcDateMidnight(deadline);

  if (todayUtc === null || deadlineUtc === null) {
    throw new AppError(400, "Goal deadline must be a valid date.", "INVALID_DEADLINE");
  }

  const diffDays = Math.floor((deadlineUtc - todayUtc) / MS_PER_UTC_DAY);
  const days = diffDays + 1;

  if (days < 1) {
    throw new AppError(
      400,
      "Goal deadline is in the past. Please update the goal deadline before generating a study plan.",
      "PAST_DEADLINE"
    );
  }

  if (days > MAX_PLAN_DAYS) {
    throw new AppError(
      400,
      `Study plans cannot exceed ${MAX_PLAN_DAYS} inclusive UTC calendar days (requested ${days} days).`,
      "PLAN_TOO_LONG"
    );
  }

  const numericHours = Number(hoursPerDay);
  if (!Number.isFinite(numericHours) || numericHours <= 0 || numericHours > 24) {
    throw new AppError(
      400,
      "Goal hoursPerDay must be a positive number up to 24.",
      "INVALID_HOURS"
    );
  }

  const availableHours = Math.round(days * numericHours * 100) / 100;
  const deadlineIsoDate = new Date(deadlineUtc).toISOString().slice(0, 10);

  return {
    days,
    hoursPerDay: numericHours,
    availableHours,
    deadlineIsoDate,
  };
}

export function validatePreviewBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }
  const { goalId } = body;
  if (!isValidObjectId(goalId)) {
    throw new AppError(400, "A valid MongoDB goalId is required.", "INVALID_GOAL_ID");
  }
  return { goalId };
}

export function validateConfirmBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { goalId, goalVersion, generatedPlan, previewId } = body;

  if (!isValidObjectId(goalId)) {
    throw new AppError(400, "A valid MongoDB goalId is required.", "INVALID_GOAL_ID");
  }

  if (typeof goalVersion !== "string" || goalVersion.trim().length === 0) {
    throw new AppError(
      400,
      "goalVersion from the preview response is required.",
      "INVALID_GOAL_VERSION"
    );
  }

  if (typeof generatedPlan !== "string") {
    throw new AppError(400, "generatedPlan must be a string.", "INVALID_PLAN_TEXT");
  }

  const trimmedPlan = generatedPlan.trim();
  if (trimmedPlan.length === 0) {
    throw new AppError(400, "generatedPlan cannot be blank.", "BLANK_PLAN_TEXT");
  }

  if (trimmedPlan.length > MAX_PLAN_LENGTH) {
    throw new AppError(
      400,
      `generatedPlan exceeds the maximum length of ${MAX_PLAN_LENGTH} characters.`,
      "PLAN_TOO_LONG_TEXT"
    );
  }

  let normalizedPreviewId = null;
  if (previewId !== undefined && previewId !== null && previewId !== "") {
    if (typeof previewId !== "string" || previewId.trim().length > 128) {
      throw new AppError(400, "previewId must be a string up to 128 characters.", "INVALID_PREVIEW_ID");
    }
    normalizedPreviewId = previewId.trim();
  }

  return {
    goalId,
    goalVersion: goalVersion.trim(),
    generatedPlan: trimmedPlan,
    previewId: normalizedPreviewId,
  };
}

export function validateGoalPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const result = {};

  if (!partial || body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim().length === 0 || body.title.trim().length > 200) {
      throw new AppError(400, "title must be a non-empty string up to 200 characters.", "INVALID_TITLE");
    }
    result.title = body.title.trim();
  }

  if (!partial || body.topics !== undefined) {
    if (!Array.isArray(body.topics) || body.topics.length === 0) {
      throw new AppError(400, "topics must be a non-empty array of strings.", "INVALID_TOPICS");
    }
    const cleaned = body.topics
      .map((t) => (typeof t === "string" ? t.trim() : ""))
      .filter(Boolean);
    if (cleaned.length === 0) {
      throw new AppError(400, "topics must contain at least one non-empty string.", "INVALID_TOPICS");
    }
    result.topics = cleaned;
  }

  if (!partial || body.deadline !== undefined) {
    const parsed = new Date(body.deadline);
    if (!body.deadline || Number.isNaN(parsed.getTime())) {
      throw new AppError(400, "deadline must be a valid ISO date.", "INVALID_DEADLINE");
    }
    result.deadline = parsed;
  }

  if (!partial || body.hoursPerDay !== undefined) {
    const hours = Number(body.hoursPerDay);
    if (!Number.isFinite(hours) || hours < 0.25 || hours > 24) {
      throw new AppError(400, "hoursPerDay must be a number between 0.25 and 24.", "INVALID_HOURS");
    }
    result.hoursPerDay = hours;
  }

  if (!partial || body.proficiency !== undefined) {
    if (!PROFICIENCY_LEVELS.includes(body.proficiency)) {
      throw new AppError(
        400,
        `proficiency must be one of: ${PROFICIENCY_LEVELS.join(", ")}.`,
        "INVALID_PROFICIENCY"
      );
    }
    result.proficiency = body.proficiency;
  }

  if (partial && Object.keys(result).length === 0) {
    throw new AppError(400, "Provide at least one valid field to update.", "EMPTY_UPDATE");
  }

  return result;
}
