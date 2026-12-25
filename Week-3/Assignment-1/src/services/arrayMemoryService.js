/**
 * Stage 2 Intermediate Exercise: Single module-level JavaScript array.
 * INTENTIONALLY UNSAFE FOR MULTI-USER / MULTI-CHAT USE:
 * All callers share the same array, causing cross-conversation context leakage.
 * Included strictly to demonstrate why a Map keyed by conversationId is required.
 */
export function createArrayMemoryService() {
  const sharedHistory = [];

  return {
    getHistory() {
      return sharedHistory.map((m) => ({ role: m.role, content: m.content }));
    },
    appendTurn(userPrompt, assistantResponse) {
      sharedHistory.push(
        { role: "user", content: userPrompt },
        { role: "assistant", content: assistantResponse }
      );
    },
    clearAll() {
      sharedHistory.length = 0;
    },
    size() {
      return sharedHistory.length;
    },
  };
}
