import { buildTutorMessages } from "../prompts/tutorPrompt.js";
import { AppError, ProviderError } from "../utils/errors.js";
import {
  validateChatBody,
  validateConversationId,
} from "../utils/validation.js";

export function createChatController({ llmService, conversationRepo }) {
  return {
    /**
     * POST /api/tutor/chat (and alias POST /api/ai/chat)
     * Reads history asynchronously from MongoDB, invokes Gemini, and awaits DB writes
     * before returning HTTP 200.
     */
    async chat(req, res, next) {
      try {
        const { conversationId, prompt } = validateChatBody(req.body);

        const history = await conversationRepo.getHistoryMessages(conversationId);
        const messages = buildTutorMessages(history, prompt);

        const rawResponse = await llmService.generateText(messages);
        const response = typeof rawResponse === "string" ? rawResponse.trim() : "";
        if (!response) {
          throw new ProviderError("AI model returned an empty response.");
        }

        // Await DB persistence before returning success
        await conversationRepo.saveSuccessfulTurn(
          conversationId,
          prompt,
          response
        );

        return res.status(200).json({
          conversationId,
          response,
        });
      } catch (err) {
        return next(err);
      }
    },

    /**
     * GET /api/conversations
     * Normal Express DB endpoint (no LLM invocation).
     */
    async listConversations(_req, res, next) {
      try {
        const conversations = await conversationRepo.listConversations();
        return res.status(200).json(conversations);
      } catch (err) {
        return next(err);
      }
    },

    /**
     * GET /api/conversations/:id/messages
     * Returns chronological messages; 404 if conversation does not exist.
     */
    async getConversationMessages(req, res, next) {
      try {
        const conversationId = validateConversationId(req.params.id);
        const conversation = await conversationRepo.findConversationById(
          conversationId
        );
        if (!conversation) {
          throw new AppError(
            404,
            "Conversation not found.",
            "CONVERSATION_NOT_FOUND"
          );
        }

        const messages = await conversationRepo.getHistoryMessages(conversationId);
        return res.status(200).json({
          conversationId,
          messages,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
