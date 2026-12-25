import { buildStudyPlanMessages } from "../prompts/goalPrompt.js";
import { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";
import { ProviderError } from "../utils/errors.js";

/**
 * Pure study plan generation service decoupled from database persistence.
 */
export function createPlannerService({ llmService }) {
  return {
    async generateStudyPlan({ goal, schedule }) {
      const messages = buildStudyPlanMessages({ goal, schedule });
      const text = await llmService.generateText(messages);

      const trimmed = typeof text === "string" ? text.trim() : "";
      if (!trimmed) {
        throw new ProviderError("AI planner returned an empty study plan.");
      }

      return trimmed.slice(0, MAX_PLAN_LENGTH);
    },
  };
}
