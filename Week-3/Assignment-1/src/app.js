import express from "express";
import cors from "cors";
import { createLLMService } from "./services/llmService.js";
import { createMapMemoryService } from "./services/mapMemoryService.js";
import { createTutorController } from "./controllers/tutorController.js";
import { createTutorRoutes } from "./routes/tutorRoutes.js";
import { AppError } from "./utils/errors.js";

export function createApp(options = {}) {
  const app = express();

  const llmService = options.llmService ?? createLLMService(options.llmOptions);
  const memoryService = options.memoryService ?? createMapMemoryService();

  app.use(
    cors({
      origin: options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "*",
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "memory-enabled-coding-tutor" });
  });

  const tutorController = createTutorController({ llmService, memoryService });
  app.use("/api/tutor", createTutorRoutes(tutorController));

  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        error: "Malformed JSON in request body.",
        code: "MALFORMED_JSON",
      });
    }
    return next(err);
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
      });
    }
    return res.status(500).json({
      error: "Internal server error.",
      code: "INTERNAL_ERROR",
    });
  });

  return app;
}
