import mongoose from "mongoose";
import { MAX_FEEDBACK_LENGTH } from "../models/Review.js";
import { AppError } from "./errors.js";

export function isValidObjectId(id) {
  return (
    typeof id === "string" &&
    mongoose.Types.ObjectId.isValid(id) &&
    /^[0-9a-fA-F]{24}$/.test(id)
  );
}

export function validateRubricBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { title, criteria, assignmentInstructions } = body;

  if (typeof title !== "string" || title.trim().length === 0 || title.trim().length > 200) {
    throw new AppError(400, "title must be a non-empty string up to 200 characters.", "INVALID_TITLE");
  }

  if (
    typeof assignmentInstructions !== "string" ||
    assignmentInstructions.trim().length === 0 ||
    assignmentInstructions.trim().length > 10000
  ) {
    throw new AppError(
      400,
      "assignmentInstructions must be a non-empty string up to 10000 characters.",
      "INVALID_INSTRUCTIONS"
    );
  }

  if (!Array.isArray(criteria) || criteria.length === 0) {
    throw new AppError(400, "criteria must be a non-empty array.", "INVALID_CRITERIA");
  }

  const normalizedCriteria = criteria.map((item, idx) => {
    if (!item || typeof item !== "object") {
      throw new AppError(400, `Criterion at index ${idx} must be an object.`, "INVALID_CRITERION");
    }
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const description =
      typeof item.description === "string" ? item.description.trim() : "";
    if (!name || name.length > 150) {
      throw new AppError(
        400,
        `Criterion at index ${idx} requires a non-empty name (max 150 chars).`,
        "INVALID_CRITERION_NAME"
      );
    }
    if (!description || description.length > 1000) {
      throw new AppError(
        400,
        `Criterion at index ${idx} requires a non-empty description (max 1000 chars).`,
        "INVALID_CRITERION_DESCRIPTION"
      );
    }
    return { name, description };
  });

  return {
    title: title.trim(),
    criteria: normalizedCriteria,
    assignmentInstructions: assignmentInstructions.trim(),
  };
}

export function validateSubmissionBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { rubricId, projectName, summary, codeExcerpt = "" } = body;

  if (!isValidObjectId(rubricId)) {
    throw new AppError(400, "A valid MongoDB rubricId is required.", "INVALID_RUBRIC_ID");
  }

  if (
    typeof projectName !== "string" ||
    projectName.trim().length === 0 ||
    projectName.trim().length > 200
  ) {
    throw new AppError(
      400,
      "projectName must be a non-empty string up to 200 characters.",
      "INVALID_PROJECT_NAME"
    );
  }

  if (
    typeof summary !== "string" ||
    summary.trim().length === 0 ||
    summary.trim().length > 10000
  ) {
    throw new AppError(
      400,
      "summary must be a non-empty string up to 10000 characters.",
      "INVALID_SUMMARY"
    );
  }

  if (typeof codeExcerpt !== "string" || codeExcerpt.length > 30000) {
    throw new AppError(
      400,
      "codeExcerpt must be a string up to 30000 characters.",
      "INVALID_CODE_EXCERPT"
    );
  }

  return {
    rubricId,
    projectName: projectName.trim(),
    summary: summary.trim(),
    codeExcerpt,
  };
}

export function validateApproveBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }

  const { finalFeedback } = body;
  if (typeof finalFeedback !== "string") {
    throw new AppError(400, "finalFeedback must be a string.", "INVALID_FINAL_FEEDBACK");
  }

  const trimmed = finalFeedback.trim();
  if (trimmed.length === 0) {
    throw new AppError(400, "finalFeedback cannot be blank.", "BLANK_FINAL_FEEDBACK");
  }

  if (trimmed.length > MAX_FEEDBACK_LENGTH) {
    throw new AppError(
      400,
      `finalFeedback cannot exceed ${MAX_FEEDBACK_LENGTH} characters.`,
      "FINAL_FEEDBACK_TOO_LONG"
    );
  }

  return { finalFeedback: trimmed };
}
