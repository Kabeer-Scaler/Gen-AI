import { buildInterviewerMessages } from "../prompts/interviewerPrompt.js";
import { buildEvaluatorMessages } from "../prompts/evaluatorPrompt.js";
import { ProviderError } from "../utils/errors.js";

export function createInterviewService({ llmService }) {
  return {
    async generateQuestions({ profile, questionCount, rubricMode = "conceptual" }) {
      const messages = buildInterviewerMessages({
        profile,
        questionCount,
        rubricMode,
      });
      const text = await llmService.generateText(messages);
      const trimmed = typeof text === "string" ? text.trim() : "";
      if (!trimmed) {
        throw new ProviderError("Interviewer model returned empty questions.");
      }
      return trimmed;
    },

    async evaluateAnswer({ profile, question, answer, rubricMode = "conceptual" }) {
      const messages = buildEvaluatorMessages({
        profile,
        question,
        answer,
        rubricMode,
      });
      const text = await llmService.generateText(messages);
      const trimmed = typeof text === "string" ? text.trim() : "";
      if (!trimmed) {
        throw new ProviderError("Evaluator model returned empty feedback.");
      }
      return trimmed;
    },
  };
}
