import express from "express";
import { validateCareerRequest } from "./utils/validation.js";

/**
 * Creates the Express application with an injected career research service.
 *
 * @param {{ analyzeCareer: (profile: object) => Promise<string> }} careerService
 */
export function createApp(careerService) {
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

  app.post("/career/analyze", async (req, res) => {
    const validation = validateCareerRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const responseText = await careerService.analyzeCareer(validation.data);
      return res.status(200).json({ response: responseText });
    } catch (error) {
      console.error("Error analyzing career profile:", error.message);
      return res.status(502).json({
        error:
          "Unable to complete career research right now. Please try again later.",
      });
    }
  });

  return app;
}
