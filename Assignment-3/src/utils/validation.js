const REQUIRED_STRINGS = ["targetRole", "experienceLevel", "location"];

/**
 * Validates POST /career/analyze request payload before calling the agent.
 *
 * @param {unknown} body
 * @returns {{ valid: true, data: { targetRole: string, currentSkills: string[], experienceLevel: string, location: string, weeksAvailable: number } } | { valid: false, error: string }}
 */
export function validateCareerRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const sanitized = {};

  for (const field of REQUIRED_STRINGS) {
    const value = body[field];
    if (typeof value !== "string" || value.trim() === "") {
      return {
        valid: false,
        error: `${field} must be a non-empty string.`,
      };
    }
    sanitized[field] = value.trim();
  }

  if (!Array.isArray(body.currentSkills)) {
    return {
      valid: false,
      error: "currentSkills must be an array of strings.",
    };
  }

  const skills = [];
  for (const skill of body.currentSkills) {
    if (typeof skill !== "string" || skill.trim() === "") {
      return {
        valid: false,
        error: "Every item in currentSkills must be a non-empty string.",
      };
    }
    skills.push(skill.trim());
  }
  sanitized.currentSkills = skills;

  if (body.weeksAvailable !== undefined) {
    if (
      typeof body.weeksAvailable !== "number" ||
      !Number.isInteger(body.weeksAvailable) ||
      body.weeksAvailable < 1 ||
      body.weeksAvailable > 52
    ) {
      return {
        valid: false,
        error: "weeksAvailable must be an integer between 1 and 52.",
      };
    }
    sanitized.weeksAvailable = body.weeksAvailable;
  } else {
    sanitized.weeksAvailable = 4;
  }

  return {
    valid: true,
    data: sanitized,
  };
}
