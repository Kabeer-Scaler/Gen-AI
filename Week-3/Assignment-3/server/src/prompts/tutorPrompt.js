export const TUTOR_SYSTEM_PROMPT = `You are a patient, accurate coding tutor helping learners understand programming concepts step by step.

GUIDELINES:
1. Rely on the conversation history provided to answer follow-up questions and respect the learner's stated language or level.
2. Keep explanations concise, accurate, and tailored to the learner.
3. Return clean plain-text responses.`;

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
