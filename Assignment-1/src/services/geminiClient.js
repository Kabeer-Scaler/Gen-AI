import { GoogleGenAI } from "@google/genai";
import { buildSupportPrompt } from "../utils/promptBuilder.js";

/**
 * Creates a reusable Gemini support service with a single GoogleGenAI client
 * initialized outside the HTTP request handler.
 *
 * @param {{ apiKey?: string, model?: string, client?: object }} [options]
 */
export function createSupportService(options = {}) {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

  let client = options.client ?? null;

  if (!client) {
    if (!apiKey || apiKey.trim() === "" || apiKey === "your_gemini_api_key_here") {
      throw new Error(
        "GEMINI_API_KEY is missing or unconfigured. Set a valid key in your .env file."
      );
    }
    client = new GoogleGenAI({ apiKey });
  }

  /**
   * Generates a policy-grounded support reply for a validated customer request.
   *
   * @param {{ customerName: string, complaint: string, tone: string }} payload
   * @returns {Promise<string>}
   */
  async function generateReply({ customerName, complaint, tone }) {
    const prompt = buildSupportPrompt({ customerName, complaint, tone });

    const result = await client.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.3,
      },
    });

    const text = typeof result?.text === "string" ? result.text.trim() : "";
    if (!text) {
      throw new Error("Model returned an empty response.");
    }

    return text;
  }

  return {
    model,
    generateReply,
  };
}
