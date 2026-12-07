import express from "express";
import { validateShoppingRequest } from "./utils/validation.js";

/**
 * Creates the Express application with an injected shopping advisor service.
 *
 * @param {{ chat: (prompt: string) => Promise<string> }} shoppingService
 */
export function createApp(shoppingService) {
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

  app.post("/shopping/chat", async (req, res) => {
    const validation = validateShoppingRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const responseText = await shoppingService.chat(validation.data.prompt);
      return res.status(200).json({ response: responseText });
    } catch (error) {
      console.error("Error processing shopping query:", error.message);
      return res.status(502).json({
        error: "Unable to process your shopping request right now. Please try again later.",
      });
    }
  });

  return app;
}
