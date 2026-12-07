import { ChatGoogle } from "@langchain/google";
import { buildEvaluationMessages } from "../utils/promptBuilder.js";

/**
 * Extracts plain text from a LangChain AIMessage content field.
 *
 * @param {unknown} content
 * @returns {string}
 */
export function extractMessageText(content) {
  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof part.text === "string") {
          return part.text;
        }
        return "";
      })
      .join("")
      .trim();
  }

  return "";
}

/**
 * Creates a reusable interview evaluation service backed by a single ChatGoogle client
 * initialized outside the HTTP request handler.
 *
 * @param {{ apiKey?: string, model?: string, llm?: { invoke: Function } }} [options]
 */
export function createInterviewEvaluator(options = {}) {
  const apiKey =
    options.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

  let llm = options.llm ?? null;

  if (!llm) {
    if (!apiKey || apiKey.trim() === "" || apiKey === "your_gemini_api_key_here") {
      throw new Error(
        "GEMINI_API_KEY is missing or unconfigured. Set a valid key in your .env file."
      );
    }

    llm = new ChatGoogle({
      model,
      apiKey,
      temperature: 0.2,
    });
  }

  /**
   * Evaluates a validated interview submission via llm.invoke().
   *
   * @param {{ topic: string, difficulty: string, question: string, candidateAnswer: string, referenceAnswer?: string }} payload
   * @returns {Promise<string>}
   */
  async function evaluateAnswer(payload) {
    const messages = buildEvaluationMessages(payload);
    const aiMessage = await llm.invoke(messages);

    const text = extractMessageText(aiMessage?.content);
    if (!text) {
      throw new Error("Model returned an empty evaluation response.");
    }

    return text;
  }

  return {
    model,
    evaluateAnswer,
  };
}
