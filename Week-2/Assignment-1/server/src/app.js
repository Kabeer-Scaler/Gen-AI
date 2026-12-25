import express from "express";
import cors from "cors";
import { StudyGoal } from "./models/StudyGoal.js";
import { StudyPlan } from "./models/StudyPlan.js";
import { createLLMService } from "./services/llmService.js";
import { createPlannerService } from "./services/plannerService.js";
import { createGoalController } from "./controllers/goalController.js";
import { createPlanController } from "./controllers/planController.js";
import { createGoalRoutes } from "./routes/goalRoutes.js";
import { createPlanRoutes } from "./routes/planRoutes.js";
import { AppError } from "./utils/errors.js";

export function createApp(options = {}) {
  const app = express();

  const StudyGoalModel = options.StudyGoalModel ?? StudyGoal;
  const StudyPlanModel = options.StudyPlanModel ?? StudyPlan;
  const llmService = options.llmService ?? createLLMService(options.llmOptions);
  const plannerService =
    options.plannerService ?? createPlannerService({ llmService });
  const nowProvider = options.nowProvider ?? (() => new Date());

  app.use(
    cors({
      origin: options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "*",
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "studypilot-plan-generator" });
  });

  const goalController = createGoalController({ StudyGoalModel });
  const planController = createPlanController({
    StudyGoalModel,
    StudyPlanModel,
    plannerService,
    nowProvider,
  });

  app.use("/api/goals", createGoalRoutes(goalController));
  app.use("/api/plans", createPlanRoutes(planController));

  // Malformed JSON body handler
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        error: "Malformed JSON in request body.",
        code: "MALFORMED_JSON",
      });
    }
    return next(err);
  });

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
      });
    }

    if (err?.name === "ValidationError" || err?.name === "CastError") {
      return res.status(400).json({
        error: err.message || "Validation error.",
        code: "VALIDATION_ERROR",
      });
    }

    return res.status(500).json({
      error: "Internal database or server error.",
      code: "INTERNAL_ERROR",
    });
  });

  return app;
}
