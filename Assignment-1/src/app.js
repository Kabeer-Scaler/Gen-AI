import express from "express";
import { validateSupportRequest } from "./utils/validation.js";

/**
 * Creates the Express application with injected supportService for testability.
 *
 * @param {{ generateReply: (payload: { customerName: string, complaint: string, tone: string }) => Promise<string> }} supportService
 */
export function createApp(supportService) {
  const app = express();

  app.use(express.json());

  // Handle malformed JSON payloads cleanly with HTTP 400
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    return next(err);
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/support/reply", async (req, res) => {
    const validation = validateSupportRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const responseText = await supportService.generateReply(validation.data);
      return res.status(200).json({ response: responseText });
    } catch (error) {
      console.error("Error generating support reply:", error.message);
      return res.status(502).json({
        error: "Unable to generate a support reply right now. Please try again later.",
      });
    }
  });

  return app;
}
