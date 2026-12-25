import { buildReviewMessages } from "../prompts/reviewPrompt.js";
import { MAX_FEEDBACK_LENGTH } from "../models/Review.js";
import { ProviderError } from "../utils/errors.js";

export function createReviewService({ llmService }) {
  return {
    async generateDraftFeedback({ rubric, submission }) {
      const messages = buildReviewMessages({ rubric, submission });
      const text = await llmService.generateText(messages);
      const trimmed = typeof text === "string" ? text.trim() : "";
      if (!trimmed) {
        throw new ProviderError("AI reviewer returned empty draft feedback.");
      }
      return trimmed.slice(0, MAX_FEEDBACK_LENGTH);
    },
  };
}
