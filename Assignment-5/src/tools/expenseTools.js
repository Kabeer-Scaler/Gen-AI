import { tool } from "langchain";
import { z } from "zod";

/**
 * Creates the independent Zod-validated LangChain tools bound to an expense store
 * and a request-scoped authorization check for the bonus add_expense tool.
 *
 * @param {ReturnType<import("../services/expenseService.js").createExpenseStore>} store
 * @param {() => boolean} isAddAuthorized
 */
export function createExpenseTools(store, isAddAuthorized = () => false) {
  const getTotalExpensesTool = tool(
    async () => {
      console.log("[Tool: get_total_expenses] Input: {}");
      return JSON.stringify(store.getTotalExpenses());
    },
    {
      name: "get_total_expenses",
      description:
        "Calculates the total amount spent across all recorded expenses in INR.",
      schema: z.object({}),
    }
  );

  const getCategoryExpensesTool = tool(
    async ({ category }) => {
      console.log(
        `[Tool: get_category_expenses] Input: ${JSON.stringify({ category })}`
      );
      return JSON.stringify(store.getCategoryExpenses(category));
    },
    {
      name: "get_category_expenses",
      description:
        "Calculates total spending in INR for a specific expense category (for example: food, travel, shopping, entertainment, utilities), or reports if no expenses exist for that category.",
      schema: z.object({
        category: z
          .string()
          .min(1)
          .describe("The expense category to look up, e.g., food or rent."),
      }),
    }
  );

  const getExpenseBreakdownTool = tool(
    async () => {
      console.log("[Tool: get_expense_breakdown] Input: {}");
      return JSON.stringify(store.getExpenseBreakdown());
    },
    {
      name: "get_expense_breakdown",
      description:
        "Groups all recorded expenses by category in INR, returning category totals and identifying the highest spending category.",
      schema: z.object({}),
    }
  );

  const getBudgetStatusTool = tool(
    async ({ proposedAmount }) => {
      console.log(
        `[Tool: get_budget_status] Input: ${JSON.stringify({ proposedAmount })}`
      );
      return JSON.stringify(store.getBudgetStatus(proposedAmount));
    },
    {
      name: "get_budget_status",
      description:
        "Returns the monthly budget, total spent, and remaining balance in INR. Optionally accepts a positive proposedAmount to check whether a new purchase fits within the remaining budget.",
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .optional()
          .describe(
            "Optional positive INR amount of a proposed additional purchase to check against remaining budget."
          ),
      }),
    }
  );

  const addExpenseTool = tool(
    async ({ category, amount }) => {
      console.log(
        `[Tool: add_expense] Input: ${JSON.stringify({ category, amount })}`
      );
      return JSON.stringify(
        store.addExpense({
          category,
          amount,
          authorized: isAddAuthorized(),
        })
      );
    },
    {
      name: "add_expense",
      description:
        "Bonus tool: records a new in-memory expense in INR for the current session only when the user has explicitly authorized expense mutations. Changes reset on server restart.",
      schema: z.object({
        category: z
          .string()
          .min(1)
          .describe("The expense category for the new expense."),
        amount: z
          .number()
          .positive()
          .describe("Positive expense amount in INR."),
      }),
    }
  );

  return [
    getTotalExpensesTool,
    getCategoryExpensesTool,
    getExpenseBreakdownTool,
    getBudgetStatusTool,
    addExpenseTool,
  ];
}
