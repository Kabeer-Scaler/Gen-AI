import { ChatGoogle } from "@langchain/google";
import { ProviderError } from "../utils/errors.js";

export function extractModelText(response) {
  if (typeof response === "string") {
    return response.trim();
  }
  const content = response?.content ?? response;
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
 * Reusable LangChain ChatGoogle invocation layer.
 * Returns only clean final text; throws ProviderError (502) on failure or empty output.
 */
export function createLLMService(options = {}) {
  const apiKey =
    options.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  const modelName =
    options.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  let modelClient = options.modelClient ?? null;

  function getClient() {
    if (modelClient) return modelClient;
    if (!apiKey) {
      throw new ProviderError(
        "GEMINI_API_KEY is not configured. Set it in server/.env to invoke Gemini."
      );
    }
    modelClient = new ChatGoogle({
      apiKey,
      model: modelName,
      temperature: options.temperature ?? 0.4,
    });
    return modelClient;
  }

  return {
    async generateText(messages) {
      const client = getClient();
      let response;
      try {
        response = await client.invoke(messages);
      } catch (err) {
        throw new ProviderError(
          `AI provider invocation failed: ${err?.message || "unknown error"}`
        );
      }

      const text = extractModelText(response);
      if (!text) {
        throw new ProviderError("AI provider returned an empty response.");
      }
      return text;
    },
  };
}
