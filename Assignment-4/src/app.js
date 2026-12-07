import express from "express";
import { validateHelpdeskRequest } from "./utils/validation.js";

/**
 * Creates the Express application with an injected helpdesk service.
 *
 * @param {{ answerPrompt: (prompt: string) => Promise<string> }} helpdeskService
 */
export function createApp(helpdeskService) {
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

  app.post("/helpdesk/chat", async (req, res) => {
    const validation = validateHelpdeskRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const responseText = await helpdeskService.answerPrompt(
        validation.data.prompt
      );
      return res.status(200).json({ response: responseText });
    } catch (error) {
      console.error("Error answering helpdesk prompt:", error.message);
      return res.status(502).json({
        error: "Unable to process your helpdesk request right now. Please try again later.",
      });
    }
  });

  return app;
}
