import { deriveConversationTitle } from "../utils/validation.js";

/**
 * MongoDB-backed conversation history service.
 * Replaces Map RAM storage with separate Conversation and Message collections.
 */
export function createConversationRepository({
  ConversationModel,
  MessageModel,
}) {
  return {
    /**
     * Fetches matching history in deterministic chronological order (createdAt, _id)
     * as lean objects mapped strictly to { role, content }.
     */
    async getHistoryMessages(conversationId) {
      const docs = await MessageModel.find({ conversationId })
        .sort({ createdAt: 1, _id: 1 })
        .select("role content -_id")
        .lean();

      return docs.map((d) => ({ role: d.role, content: d.content }));
    },

    /**
     * Upserts conversation metadata (preserving original title via $setOnInsert)
     * and persists the successful user + assistant message pair.
     * Note: Without a MongoDB replica-set transaction, these two writes are not atomic.
     */
    async saveSuccessfulTurn(conversationId, userPrompt, assistantResponse) {
      const title = deriveConversationTitle(userPrompt);
      const now = new Date();

      await ConversationModel.findOneAndUpdate(
        { _id: conversationId },
        {
          $setOnInsert: { _id: conversationId, title },
          $set: { updatedAt: now },
        },
        { upsert: true, new: true }
      );

      await MessageModel.insertMany([
        {
          conversationId,
          role: "user",
          content: userPrompt,
        },
        {
          conversationId,
          role: "assistant",
          content: assistantResponse,
        },
      ]);
    },

    /**
     * Lists conversations sorted most recently updated first.
     */
    async listConversations() {
      const docs = await ConversationModel.find({})
        .sort({ updatedAt: -1 })
        .select("_id title updatedAt")
        .lean();

      return docs.map((c) => ({
        id: c._id,
        title: c.title,
        updatedAt: c.updatedAt,
      }));
    },

    async findConversationById(conversationId) {
      return ConversationModel.findById(conversationId)
        .select("_id title updatedAt")
        .lean();
    },
  };
}
