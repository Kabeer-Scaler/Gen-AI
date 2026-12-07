/**
 * Validates POST /expenses/chat request payload before calling the agent.
 *
 * @param {unknown} body
 * @returns {{ valid: true, data: { prompt: string, allowAddExpense: boolean } } | { valid: false, error: string }}
 */
export function validateExpenseRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const { prompt, allowAddExpense } = body;
  if (typeof prompt !== "string" || prompt.trim() === "") {
    return { valid: false, error: "prompt must be a non-empty string." };
  }

  if (allowAddExpense !== undefined && typeof allowAddExpense !== "boolean") {
    return {
      valid: false,
      error: "allowAddExpense must be a boolean when provided.",
    };
  }

  return {
    valid: true,
    data: {
      prompt: prompt.trim(),
      allowAddExpense: allowAddExpense === true,
    },
  };
}
