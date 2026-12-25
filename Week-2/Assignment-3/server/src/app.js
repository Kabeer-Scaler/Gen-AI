import express from "express";
import cors from "cors";
import { Rubric } from "./models/Rubric.js";
import { Submission } from "./models/Submission.js";
import { Review } from "./models/Review.js";
import { createLLMService } from "./services/llmService.js";
import { createReviewService } from "./services/reviewService.js";
import { createRubricController } from "./controllers/rubricController.js";
import { createSubmissionController } from "./controllers/submissionController.js";
import { createReviewController } from "./controllers/reviewController.js";
import { createRubricRoutes } from "./routes/rubricRoutes.js";
import { createSubmissionRoutes } from "./routes/submissionRoutes.js";
import { createReviewRoutes } from "./routes/reviewRoutes.js";
import { AppError } from "./utils/errors.js";

export function createApp(options = {}) {
  const app = express();

  const RubricModel = options.RubricModel ?? Rubric;
  const SubmissionModel = options.SubmissionModel ?? Submission;
  const ReviewModel = options.ReviewModel ?? Review;
  const llmService = options.llmService ?? createLLMService(options.llmOptions);
  const reviewService =
    options.reviewService ?? createReviewService({ llmService });

  app.use(
    cors({
      origin: options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "*",
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "submission-review-dashboard" });
  });

  const rubricController = createRubricController({ RubricModel });
  const submissionController = createSubmissionController({
    RubricModel,
    SubmissionModel,
    ReviewModel,
    reviewService,
  });
  const reviewController = createReviewController({
    ReviewModel,
    SubmissionModel,
  });

  app.use("/api/rubrics", createRubricRoutes(rubricController));
  app.use("/api/submissions", createSubmissionRoutes(submissionController));
  app.use("/api/reviews", createReviewRoutes(reviewController));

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
