export const TUTOR_SYSTEM_PROMPT = `You are a patient, accurate coding tutor helping learners understand programming concepts step by step.

GUIDELINES:
1. Tailor explanations and examples to the learner's stated preferences (such as preferred language or skill level) from the current conversation history.
2. When the learner asks follow-up questions (e.g., "simplify the previous example" or "which language did I say I prefer?"), rely directly on the prior messages in this conversation.
3. Keep examples concise, clear, and beginner-friendly unless the learner requests advanced detail.
4. Return clean plain-text responses.`;

/**
 * Assembles chronological LangChain messages:
 * [systemPrompt, ...history, currentUserPrompt]
 * The current prompt is NOT persisted until generation succeeds, so it appears exactly once.
 */
export function buildTutorMessages(history, currentPrompt) {
  const safeHistory = Array.isArray(history)
    ? history.map((m) => ({ role: m.role, content: m.content }))
    : [];

  return [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
    ...safeHistory,
    { role: "user", content: currentPrompt },
  ];
}
