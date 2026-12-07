import { AsyncLocalStorage } from "node:async_hooks";
import { createAgent } from "langchain";
import { ChatGoogle } from "@langchain/google";
import { createExpenseStore } from "./expenseService.js";
import { createExpenseTools } from "../tools/expenseTools.js";

export const EXPENSE_SYSTEM_PROMPT = `You are an AI Smart Expense Assistant for a personal budgeting app. All amounts are in INR for the current simulated month.

### STRICT RULES
1. ALWAYS call the appropriate expense tools to retrieve verified figures BEFORE stating any numbers, totals, category breakdowns, or budget balances.
2. NEVER perform mental arithmetic for totals, category sums, or budget differences; rely strictly on the numbers returned by the tools.
3. For combined questions (such as highest spending category AND remaining budget), call all relevant tools (\`get_expense_breakdown\`, \`get_budget_status\`, etc.).
4. When the user asks whether they can spend an additional amount (for example, "Can I spend another INR 8,000?"), pass \`proposedAmount\` to \`get_budget_status\` so the exact remaining/exceeded figure is computed by the tool.
5. If a category has no recorded expenses (for example, "rent"), clearly state that there are no recorded expenses for that category.
6. Ground all budgeting or cost-reduction suggestions in the actual spending breakdown returned by the tools, and clearly distinguish factual tool figures from discretionary advice.
7. Only call \`add_expense\` if the user explicitly asks to add/record an expense. If \`add_expense\` returns an authorization error, explain that explicit user authorization (\`allowAddExpense: true\`) is required; if it succeeds, mention that the change is in-memory and resets on server restart.
8. Return ONLY clean natural-language text for the user.`;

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
 * Creates a reusable smart expense assistant service initialized once outside HTTP handlers.
 *
 * @param {{ apiKey?: string, model?: string, agent?: { invoke: Function }, store?: ReturnType<typeof createExpenseStore> }} [options]
 */
export function createExpenseAssistantService(options = {}) {
  const apiKey =
    options.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

  const authStorage = new AsyncLocalStorage();
  const store = options.store ?? createExpenseStore();

  let agent = options.agent ?? null;

  if (!agent) {
    if (
      !apiKey ||
      apiKey.trim() === "" ||
      apiKey === "your_gemini_api_key_here"
    ) {
      throw new Error(
        "GEMINI_API_KEY is missing or unconfigured. Set a valid key in your .env file."
      );
    }

    const llm = new ChatGoogle({
      model,
      apiKey,
      temperature: 0.1,
    });

    const tools = createExpenseTools(
      store,
      () => authStorage.getStore()?.allowAddExpense === true
    );

    agent = createAgent({
      model: llm,
      tools,
      systemPrompt: EXPENSE_SYSTEM_PROMPT,
    });
  }

  /**
   * Answers a validated expense chat prompt.
   *
   * @param {string} prompt
   * @param {{ allowAddExpense?: boolean }} [context]
   * @returns {Promise<string>}
   */
  async function chat(prompt, context = {}) {
    const allowAddExpense = context.allowAddExpense === true;

    const result = await authStorage.run({ allowAddExpense }, () =>
      agent.invoke({
        messages: [{ role: "user", content: prompt }],
      })
    );

    const text = extractFinalAgentText(result);
    if (!text) {
      throw new Error("Agent returned an empty response.");
    }

    return text;
  }

  return {
    model,
    store,
    chat,
  };
}
