import express from "express";
import { validateExpenseRequest } from "./utils/validation.js";

/**
 * Creates the Express application with an injected expense assistant service.
 *
 * @param {{ chat: (prompt: string, context?: { allowAddExpense?: boolean }) => Promise<string> }} expenseService
 */
export function createApp(expenseService) {
  const app = express();

  app.use(express.json());

  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    return next(err);
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/expenses/chat", async (req, res) => {
    const validation = validateExpenseRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const responseText = await expenseService.chat(validation.data.prompt, {
        allowAddExpense: validation.data.allowAddExpense,
      });
      return res.status(200).json({ response: responseText });
    } catch (error) {
      console.error("Error processing expense request:", error.message);
      return res.status(502).json({
        error: "Unable to process your expense query right now. Please try again later.",
      });
    }
  });

  return app;
}
