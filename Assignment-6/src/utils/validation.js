/**
 * Validates POST /shopping/chat request payload before calling the agent.
 *
 * @param {unknown} body
 * @returns {{ valid: true, data: { prompt: string } } | { valid: false, error: string }}
 */
export function validateShoppingRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const { prompt } = body;
  if (typeof prompt !== "string" || prompt.trim() === "") {
    return { valid: false, error: "prompt must be a non-empty string." };
  }

  return {
    valid: true,
    data: { prompt: prompt.trim() },
  };
}
