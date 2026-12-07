import { initialExpenses, monthlyBudget } from "../data/expensesData.js";

/**
 * Creates a deterministic expense store & calculation service.
 * Avoids mutating starter data and performs all arithmetic in JavaScript.
 *
 * @param {{ expenses?: Array<{ id: number, category: string, amount: number }>, budget?: number }} [options]
 */
export function createExpenseStore(options = {}) {
  const expenses = (options.expenses ?? initialExpenses).map((item) => ({
    ...item,
  }));
  const budget = options.budget ?? monthlyBudget;

  function getTotalExpenses() {
    const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
    return {
      currency: "INR",
      totalExpenses,
      transactionCount: expenses.length,
    };
  }

  function getCategoryExpenses(rawCategory) {
    if (typeof rawCategory !== "string" || rawCategory.trim() === "") {
      return {
        found: false,
        currency: "INR",
        category: "",
        totalAmount: 0,
        message: "No valid category was provided.",
      };
    }

    const normalized = rawCategory.trim().toLowerCase();
    const matching = expenses.filter(
      (item) => item.category.toLowerCase() === normalized
    );

    if (matching.length === 0) {
      return {
        found: false,
        currency: "INR",
        category: normalized,
        totalAmount: 0,
        message: `No recorded expenses found for category "${normalized}".`,
      };
    }

    const totalAmount = matching.reduce((sum, item) => sum + item.amount, 0);
    return {
      found: true,
      currency: "INR",
      category: normalized,
      totalAmount,
      transactionCount: matching.length,
    };
  }

  function getExpenseBreakdown() {
    const grouped = expenses.reduce((acc, item) => {
      const cat = item.category.toLowerCase();
      acc[cat] = (acc[cat] ?? 0) + item.amount;
      return acc;
    }, {});

    const rankedCategories = Object.entries(grouped)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const totalExpenses = rankedCategories.reduce(
      (sum, entry) => sum + entry.amount,
      0
    );

    return {
      currency: "INR",
      totalExpenses,
      highestCategory: rankedCategories[0] ?? null,
      breakdown: grouped,
      rankedCategories,
    };
  }

  function getBudgetStatus(proposedAmount) {
    const { totalExpenses } = getTotalExpenses();
    const remainingBudget = budget - totalExpenses;

    const status = {
      currency: "INR",
      monthlyBudget: budget,
      totalSpent: totalExpenses,
      remainingBudget,
      isOverBudget: remainingBudget < 0,
      exceededBy: remainingBudget < 0 ? Math.abs(remainingBudget) : 0,
    };

    if (
      typeof proposedAmount === "number" &&
      Number.isFinite(proposedAmount) &&
      proposedAmount > 0
    ) {
      const remainingAfterPurchase = remainingBudget - proposedAmount;
      status.proposedAmount = proposedAmount;
      status.projectedTotal = totalExpenses + proposedAmount;
      status.canAfford = remainingAfterPurchase >= 0;
      status.remainingAfterPurchase = remainingAfterPurchase;
      status.proposedExceedsBy =
        remainingAfterPurchase < 0 ? Math.abs(remainingAfterPurchase) : 0;
    }

    return status;
  }

  function addExpense({ category, amount, authorized }) {
    if (authorized !== true) {
      return {
        added: false,
        error:
          "Explicit user authorization (allowAddExpense: true) is required before adding an expense.",
      };
    }

    if (typeof category !== "string" || category.trim() === "") {
      return {
        added: false,
        error: "category must be a non-empty string.",
      };
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      return {
        added: false,
        error: "amount must be a positive finite number.",
      };
    }

    const newExpense = {
      id: expenses.length > 0 ? Math.max(...expenses.map((e) => e.id)) + 1 : 1,
      category: category.trim().toLowerCase(),
      amount,
    };
    expenses.push(newExpense);

    return {
      added: true,
      currency: "INR",
      expense: newExpense,
      note: "Added in memory only; changes reset when the server restarts.",
      updatedBudgetStatus: getBudgetStatus(),
    };
  }

  return {
    getTotalExpenses,
    getCategoryExpenses,
    getExpenseBreakdown,
    getBudgetStatus,
    addExpense,
  };
}
