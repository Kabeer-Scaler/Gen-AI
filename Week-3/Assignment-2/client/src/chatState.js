/**
 * Pure, immutable state helpers for the multi-conversation chat UI.
 * Keeps conversation IDs stable (created via crypto.randomUUID() only on init or New Chat),
 * derives titles from the first user prompt (no LLM title calls),
 * and routes asynchronous replies strictly to the captured originating conversationId.
 */

export function generateConversationId() {
  return crypto.randomUUID();
}

export function deriveTitleFromPrompt(prompt, maxLen = 48) {
  const cleaned = String(prompt || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "New Chat";
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
}

export function createChatRecord(id = generateConversationId()) {
  return {
    id,
    title: "New Chat",
    messages: [],
  };
}

export function createInitialChatState(idFactory = generateConversationId) {
  const firstChat = createChatRecord(idFactory());
  return {
    activeId: firstChat.id,
    order: [firstChat.id],
    chats: { [firstChat.id]: firstChat },
  };
}

export function addNewChat(state, idFactory = generateConversationId) {
  const chat = createChatRecord(idFactory());
  return {
    activeId: chat.id,
    order: [chat.id, ...state.order],
    chats: { ...state.chats, [chat.id]: chat },
  };
}

export function appendUserMessage(state, originatingId, prompt) {
  const target = state.chats[originatingId];
  if (!target) return state;

  const isFirstMessage = target.messages.length === 0;
  const updatedChat = {
    ...target,
    title: isFirstMessage ? deriveTitleFromPrompt(prompt) : target.title,
    messages: [...target.messages, { role: "user", content: prompt }],
  };

  return {
    ...state,
    chats: { ...state.chats, [originatingId]: updatedChat },
  };
}

/**
 * Appends assistant reply ONLY to the originatingId captured before the async call.
 * If the user deleted that chat before the reply arrived, it safely ignores the stale reply.
 */
export function appendAssistantMessage(state, originatingId, responseText) {
  const target = state.chats[originatingId];
  if (!target) return state;

  const updatedChat = {
    ...target,
    messages: [...target.messages, { role: "assistant", content: responseText }],
  };

  return {
    ...state,
    chats: { ...state.chats, [originatingId]: updatedChat },
  };
}

/**
 * Removes a chat from local UI state; creates a fresh empty chat if the last one is deleted.
 */
export function removeLocalChat(state, targetId, idFactory = generateConversationId) {
  if (!state.chats[targetId]) return state;

  const nextChats = { ...state.chats };
  delete nextChats[targetId];
  const nextOrder = state.order.filter((id) => id !== targetId);

  if (nextOrder.length === 0) {
    return createInitialChatState(idFactory);
  }

  const nextActiveId =
    state.activeId === targetId ? nextOrder[0] : state.activeId;

  return {
    activeId: nextActiveId,
    order: nextOrder,
    chats: nextChats,
  };
}
