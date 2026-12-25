import { AppError } from "./errors.js";
import { MAX_TITLE_LENGTH } from "../models/Conversation.js";

const CONVERSATION_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/;
export const MAX_PROMPT_LENGTH = 10000;

export function validateConversationId(conversationId) {
  if (typeof conversationId !== "string") {
    throw new AppError(400, "conversationId must be a non-empty string.", "INVALID_CONVERSATION_ID");
  }
  const trimmed = conversationId.trim();
  if (!trimmed || !CONVERSATION_ID_REGEX.test(trimmed)) {
    throw new AppError(
      400,
      "conversationId must be 1–100 characters using letters, numbers, hyphens, or underscores.",
      "INVALID_CONVERSATION_ID"
    );
  }
  return trimmed;
}

export function validatePrompt(prompt) {
  if (typeof prompt !== "string") {
    throw new AppError(400, "prompt must be a non-empty string.", "INVALID_PROMPT");
  }
  const trimmed = prompt.trim();
  if (!trimmed) {
    throw new AppError(400, "prompt cannot be empty.", "EMPTY_PROMPT");
  }
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    throw new AppError(
      400,
      `prompt exceeds maximum length of ${MAX_PROMPT_LENGTH} characters.`,
      "PROMPT_TOO_LONG"
    );
  }
  return trimmed;
}

export function validateChatBody(body) {
  if (!body || typeof body !== "object") {
    throw new AppError(400, "Request body must be a JSON object.", "INVALID_BODY");
  }
  return {
    conversationId: validateConversationId(body.conversationId),
    prompt: validatePrompt(body.prompt),
  };
}

export function deriveConversationTitle(firstPrompt) {
  const normalized = String(firstPrompt || "").trim().replace(/\s+/g, " ");
  return normalized.slice(0, MAX_TITLE_LENGTH);
}
