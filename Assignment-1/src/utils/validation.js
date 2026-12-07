import { ALLOWED_TONES } from "../config/policies.js";

/**
 * Validates the POST /support/reply request body.
 * Rejects non-string, blank, or unsupported values before any model call.
 *
 * @param {unknown} body
 * @returns {{ valid: true, data: { customerName: string, complaint: string, tone: string } } | { valid: false, error: string }}
 */
export function validateSupportRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const { customerName, complaint, tone } = body;

  if (typeof customerName !== "string" || customerName.trim() === "") {
    return {
      valid: false,
      error: "customerName must be a non-empty string.",
    };
  }

  if (typeof complaint !== "string" || complaint.trim() === "") {
    return {
      valid: false,
      error: "complaint must be a non-empty string.",
    };
  }

  if (typeof tone !== "string" || tone.trim() === "") {
    return {
      valid: false,
      error: `tone must be a non-empty string. Allowed tones: ${ALLOWED_TONES.join(", ")}.`,
    };
  }

  const normalizedTone = tone.trim().toLowerCase();
  if (!ALLOWED_TONES.includes(normalizedTone)) {
    return {
      valid: false,
      error: `Unsupported tone "${tone}". Allowed tones: ${ALLOWED_TONES.join(", ")}.`,
    };
  }

  return {
    valid: true,
    data: {
      customerName: customerName.trim(),
      complaint: complaint.trim(),
      tone: normalizedTone,
    },
  };
}
