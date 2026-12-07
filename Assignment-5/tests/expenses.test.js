import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createExpenseStore } from "../src/services/expenseService.js";
import { createExpenseTools } from "../src/tools/expenseTools.js";
import { validateExpenseRequest } from "../src/utils/validation.js";
import {
  createExpenseAssistantService,
  extractFinalAgentText,
} from "../src/services/expenseAgent.js";
import { createApp } from "../src/app.js";

describe("createExpenseStore deterministic calculations", () => {
  it("matches all reference totals from starter data", () => {
    const store = createExpenseStore();

    assert.equal(store.getTotalExpenses().totalExpenses, 13500);
    assert.equal(store.getCategoryExpenses("food").totalAmount, 2200);
    assert.equal(store.getCategoryExpenses("travel").totalAmount, 1800);
    assert.equal(store.getCategoryExpenses("shopping").totalAmount, 5500);
    assert.equal(store.getCategoryExpenses("entertainment").totalAmount, 2200);
    assert.equal(store.getCategoryExpenses("utilities").totalAmount, 1800);

    const breakdown = store.getExpenseBreakdown();
    assert.equal(breakdown.highestCategory.category, "shopping");
    assert.equal(breakdown.highestCategory.amount, 5500);

    const budget = store.getBudgetStatus();
    assert.equal(budget.monthlyBudget, 20000);
    assert.equal(budget.totalSpent, 13500);
    assert.equal(budget.remainingBudget, 6500);
    assert.equal(budget.isOverBudget, false);
  });

  it("handles unknown categories, empty data, and proposed spend exceeding budget", () => {
    const store = createExpenseStore();

    const rent = store.getCategoryExpenses("rent");
    assert.equal(rent.found, false);
    assert.equal(rent.totalAmount, 0);

    const proposed = store.getBudgetStatus(8000);
    assert.equal(proposed.canAfford, false);
    assert.equal(proposed.proposedExceedsBy, 1500);

    const emptyStore = createExpenseStore({ expenses: [], budget: 1000 });
    assert.equal(emptyStore.getTotalExpenses().totalExpenses, 0);
    assert.equal(emptyStore.getBudgetStatus().remainingBudget, 1000);

    const overBudgetStore = createExpenseStore({
      expenses: [{ id: 1, category: "rent", amount: 5000 }],
      budget: 4000,
    });
    assert.equal(overBudgetStore.getBudgetStatus().isOverBudget, true);
    assert.equal(overBudgetStore.getBudgetStatus().exceededBy, 1000);
  });

  it("enforces positive finite amount and explicit authorization on addExpense", () => {
    const store = createExpenseStore();

    const unauthorized = store.addExpense({
      category: "food",
      amount: 500,
      authorized: false,
    });
    assert.equal(unauthorized.added, false);

    const invalidAmount = store.addExpense({
      category: "food",
      amount: -100,
      authorized: true,
    });
    assert.equal(invalidAmount.added, false);

    const valid = store.addExpense({
      category: "books",
      amount: 500,
      authorized: true,
    });
    assert.equal(valid.added, true);
    assert.equal(store.getTotalExpenses().totalExpenses, 14000);
    assert.equal(store.getBudgetStatus().remainingBudget, 6000);
  });
});

describe("createExpenseTools (Zod + LangChain tools)", () => {
  it("invokes all four read tools and validates schemas", async () => {
    const store = createExpenseStore();
    let authorized = false;
    const tools = createExpenseTools(store, () => authorized);
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

    const total = JSON.parse(await byName.get_total_expenses.invoke({}));
    assert.equal(total.totalExpenses, 13500);

    const food = JSON.parse(
      await byName.get_category_expenses.invoke({ category: "Food" })
    );
    assert.equal(food.totalAmount, 2200);

    const breakdown = JSON.parse(await byName.get_expense_breakdown.invoke({}));
    assert.equal(breakdown.highestCategory.category, "shopping");

    const budget = JSON.parse(
      await byName.get_budget_status.invoke({ proposedAmount: 8000 })
    );
    assert.equal(budget.proposedExceedsBy, 1500);

    await assert.rejects(() =>
      byName.get_category_expenses.invoke({ category: "" })
    );
    await assert.rejects(() =>
      byName.add_expense.invoke({ category: "food", amount: -50 })
    );

    const blockedAdd = JSON.parse(
      await byName.add_expense.invoke({ category: "food", amount: 100 })
    );
    assert.equal(blockedAdd.added, false);

    authorized = true;
    const allowedAdd = JSON.parse(
      await byName.add_expense.invoke({ category: "food", amount: 100 })
    );
    assert.equal(allowedAdd.added, true);
  });
});

describe("validateExpenseRequest & createExpenseAssistantService", () => {
  it("validates prompt and optional allowAddExpense", () => {
    assert.deepEqual(
      validateExpenseRequest({ prompt: "  How much have I spent? " }).data,
      { prompt: "How much have I spent?", allowAddExpense: false }
    );
    assert.equal(validateExpenseRequest({ prompt: "   " }).valid, false);
    assert.equal(
      validateExpenseRequest({ prompt: "Hi", allowAddExpense: "yes" }).valid,
      false
    );
  });

  it("extracts only final AI text and validates API key", () => {
    assert.equal(
      extractFinalAgentText({
        messages: [
          { role: "user", content: "Total?" },
          { role: "tool", content: '{"totalExpenses":13500}' },
          { role: "ai", content: "You have spent INR 13,500." },
        ],
      }),
      "You have spent INR 13,500."
    );
    assert.throws(
      () => createExpenseAssistantService({ apiKey: "" }),
      /GEMINI_API_KEY/
    );
  });
});

describe("POST /expenses/chat HTTP endpoint", () => {
  async function withServer(expenseService, fn) {
    const app = createApp(expenseService);
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    try {
      await fn(baseUrl);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }

  it("returns 200 and only { response } for valid prompt", async () => {
    const mockService = {
      async chat() {
        return "You have spent INR 13,500.";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/expenses/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "How much have I spent?" }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.deepEqual(Object.keys(body), ["response"]);
    });
  });

  it("returns 400 and never calls agent for invalid prompt", async () => {
    let called = false;
    const mockService = {
      async chat() {
        called = true;
        return "unused";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/expenses/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "" }),
      });
      assert.equal(res.status, 400);
    });
    assert.equal(called, false);
  });

  it("returns generic 502 on upstream failure", async () => {
    const failingService = {
      async chat() {
        throw new Error("Sensitive upstream error");
      },
    };

    await withServer(failingService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/expenses/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "How much have I spent?" }),
      });
      assert.equal(res.status, 502);
      const body = await res.json();
      assert.doesNotMatch(body.error, /Sensitive upstream/);
    });
  });
});
