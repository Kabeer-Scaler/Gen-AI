import express from "express";
import { validateEvaluationRequest } from "./utils/validation.js";

/**
 * Creates the Express application with an injected evaluator service for testability.
 *
 * @param {{ evaluateAnswer: (payload: object) => Promise<string> }} evaluatorService
 */
export function createApp(evaluatorService) {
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

  app.post("/interview/evaluate", async (req, res) => {
    const validation = validateEvaluationRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const responseText = await evaluatorService.evaluateAnswer(validation.data);
      return res.status(200).json({ response: responseText });
    } catch (error) {
      console.error("Error evaluating interview answer:", error.message);
      return res.status(502).json({
        error: "Unable to evaluate the answer right now. Please try again later.",
      });
    }
  });

  return app;
}
