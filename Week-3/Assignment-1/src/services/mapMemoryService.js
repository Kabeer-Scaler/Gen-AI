/**
 * Stage 3: Map-backed in-memory conversation history service keyed by conversationId.
 * Each conversationId maintains an isolated chronological array of { role, content } pairs.
 */
export function createMapMemoryService() {
  const store = new Map();

  return {
    has(conversationId) {
      return store.has(conversationId);
    },

    /**
     * Returns a shallow-cloned array of { role, content } messages for the given ID.
     * Unseen IDs return an empty array without mutating the Map.
     */
    getHistory(conversationId) {
      const messages = store.get(conversationId);
      if (!messages) return [];
      return messages.map((m) => ({ role: m.role, content: m.content }));
    },

    /**
     * Stores a completed user + assistant turn AFTER a successful non-empty model reply.
     */
    appendTurn(conversationId, userPrompt, assistantResponse) {
      const existing = store.get(conversationId) ?? [];
      existing.push(
        { role: "user", content: userPrompt },
        { role: "assistant", content: assistantResponse }
      );
      store.set(conversationId, existing);
    },

    /**
     * Clears one conversation without affecting any other conversation.
     */
    clearConversation(conversationId) {
      return store.delete(conversationId);
    },

    listConversationIds() {
      return Array.from(store.keys());
    },

    conversationCount() {
      return store.size;
    },
  };
}
