import { createAgent } from "langchain";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import {
  buildCareerUserPrompt,
  CAREER_SYSTEM_PROMPT,
} from "../utils/promptBuilder.js";

/**
 * Extracts plain text from a LangChain message content field.
 *
 * @param {unknown} content
 * @returns {string}
 */
export function extractContentText(content) {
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
 * Extracts only the final AI textual response from an agent.invoke() result,
 * ignoring intermediate tool calls and tool result messages.
 *
 * @param {{ messages?: Array<any> }} result
 * @returns {string}
 */
export function extractFinalAgentText(result) {
  const messages = Array.isArray(result?.messages) ? result.messages : [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    const type =
      typeof msg?._getType === "function"
        ? msg._getType()
        : msg?.type ?? msg?.role;

    if (type === "ai" || type === "assistant") {
      const text = extractContentText(msg?.content);
      if (text) {
        return text;
      }
    }
  }
  return "";
}

/**
 * Creates a reusable career research agent service initialized once outside HTTP handlers.
 *
 * @param {{ geminiApiKey?: string, tavilyApiKey?: string, model?: string, agent?: { invoke: Function } }} [options]
 */
export function createCareerResearchService(options = {}) {
  const geminiApiKey =
    options.geminiApiKey ??
    process.env.GEMINI_API_KEY ??
    process.env.GOOGLE_API_KEY;
  const tavilyApiKey = options.tavilyApiKey ?? process.env.TAVILY_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

  let agent = options.agent ?? null;

  if (!agent) {
    if (
      !geminiApiKey ||
      geminiApiKey.trim() === "" ||
      geminiApiKey === "your_gemini_api_key_here"
    ) {
      throw new Error(
        "GEMINI_API_KEY is missing or unconfigured. Set a valid key in your .env file."
      );
    }

    if (
      !tavilyApiKey ||
      tavilyApiKey.trim() === "" ||
      tavilyApiKey === "your_tavily_api_key_here"
    ) {
      throw new Error(
        "TAVILY_API_KEY is missing or unconfigured. Set a valid key in your .env file."
      );
    }

    const llm = new ChatGoogle({
      model,
      apiKey: geminiApiKey,
      temperature: 0.2,
    });

    const searchTool = new TavilySearch({
      maxResults: 5,
      topic: "general",
      searchDepth: "basic",
      tavilyApiKey,
    });

    agent = createAgent({
      model: llm,
      tools: [searchTool],
      systemPrompt: CAREER_SYSTEM_PROMPT,
    });
  }

  /**
   * Runs the career research agent for a validated student profile.
   *
   * @param {{ targetRole: string, currentSkills: string[], experienceLevel: string, location: string, weeksAvailable: number }} profile
   * @returns {Promise<string>}
   */
  async function analyzeCareer(profile) {
    const userPrompt = buildCareerUserPrompt(profile);
    const result = await agent.invoke({
      messages: [{ role: "user", content: userPrompt }],
    });

    const text = extractFinalAgentText(result);
    if (!text) {
      throw new Error("Agent returned an empty response.");
    }

    return text;
  }

  return {
    model,
    analyzeCareer,
  };
}
