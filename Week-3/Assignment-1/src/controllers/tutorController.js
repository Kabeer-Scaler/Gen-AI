import { buildTutorMessages } from "../prompts/tutorPrompt.js";
import { ProviderError } from "../utils/errors.js";
import {
  validateChatBody,
  validateConversationId,
  validatePrompt,
} from "../utils/validation.js";

export function createTutorController({ llmService, memoryService }) {
  return {
    /**
     * Stage 1 demonstration endpoint: stateless chat (system + current user prompt only).
     */
    async statelessChat(req, res, next) {
      try {
        const prompt = validatePrompt(req.body?.prompt);
        const messages = buildTutorMessages([], prompt);
        const response = await llmService.generateText(messages);
        if (!response || !response.trim()) {
          throw new ProviderError("Tutor returned an empty response.");
        }
        return res.status(200).json({ mode: "stateless", response: response.trim() });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * Stage 3 production endpoint: POST /api/tutor/chat
     * Uses Map-backed per-conversation history.
     * Current prompt is NOT added to stored history until generation succeeds.
     */
    async chat(req, res, next) {
      try {
        const { conversationId, prompt } = validateChatBody(req.body);
        const history = memoryService.getHistory(conversationId);
        const messages = buildTutorMessages(history, prompt);

        const rawResponse = await llmService.generateText(messages);
        const response = typeof rawResponse === "string" ? rawResponse.trim() : "";
        if (!response) {
          throw new ProviderError("Tutor returned an empty response.");
        }

        // Persist both messages ONLY after a successful non-empty response
        memoryService.appendTurn(conversationId, prompt, response);

        return res.status(200).json({
          conversationId,
          response,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * DELETE /api/tutor/conversations/:id
     * Clears one conversation from RAM without affecting others. Returns 204.
     */
    async clearConversation(req, res, next) {
      try {
        const conversationId = validateConversationId(req.params.id);
        memoryService.clearConversation(conversationId);
        return res.status(204).end();
      } catch (err) {
        return next(err);
      }
    },
  };
}
