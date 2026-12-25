import express from "express";
import cors from "cors";
import { InterviewProfile } from "./models/InterviewProfile.js";
import { PracticeSet } from "./models/PracticeSet.js";
import { AnswerReview } from "./models/AnswerReview.js";
import { createLLMService } from "./services/llmService.js";
import { createInterviewService } from "./services/interviewService.js";
import { createProfileController } from "./controllers/profileController.js";
import { createPracticeController } from "./controllers/practiceController.js";
import { createProfileRoutes } from "./routes/profileRoutes.js";
import { createPracticeRoutes } from "./routes/practiceRoutes.js";
import { AppError } from "./utils/errors.js";

export function createApp(options = {}) {
  const app = express();

  const InterviewProfileModel =
    options.InterviewProfileModel ?? InterviewProfile;
  const PracticeSetModel = options.PracticeSetModel ?? PracticeSet;
  const AnswerReviewModel = options.AnswerReviewModel ?? AnswerReview;
  const llmService = options.llmService ?? createLLMService(options.llmOptions);
  const interviewService =
    options.interviewService ?? createInterviewService({ llmService });

  app.use(
    cors({
      origin: options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "*",
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "interview-prep-workspace" });
  });

  const profileController = createProfileController({
    InterviewProfileModel,
    AnswerReviewModel,
    PracticeSetModel,
  });

  const practiceController = createPracticeController({
    InterviewProfileModel,
    PracticeSetModel,
    AnswerReviewModel,
    interviewService,
  });

  app.use("/api/profiles", createProfileRoutes(profileController));
  app.use("/api/practice", createPracticeRoutes(practiceController));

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
