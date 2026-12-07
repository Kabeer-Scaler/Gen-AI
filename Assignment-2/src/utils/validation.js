const REQUIRED_FIELDS = ["topic", "difficulty", "question", "candidateAnswer"];

/**
 * Validates the POST /interview/evaluate request body.
 * Rejects missing, non-string, or whitespace-only fields before calling the model.
 *
 * @param {unknown} body
 * @returns {{ valid: true, data: { topic: string, difficulty: string, question: string, candidateAnswer: string, referenceAnswer?: string } } | { valid: false, error: string }}
 */
export function validateEvaluationRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const sanitized = {};

  for (const field of REQUIRED_FIELDS) {
    const value = body[field];
    if (typeof value !== "string" || value.trim() === "") {
      return {
        valid: false,
        error: `${field} must be a non-empty string.`,
      };
    }
    sanitized[field] = value.trim();
  }

  if (body.referenceAnswer !== undefined) {
    if (
      typeof body.referenceAnswer !== "string" ||
      body.referenceAnswer.trim() === ""
    ) {
      return {
        valid: false,
        error: "referenceAnswer must be a non-empty string when provided.",
      };
    }
    sanitized.referenceAnswer = body.referenceAnswer.trim();
  }

  return {
    valid: true,
    data: sanitized,
  };
}
