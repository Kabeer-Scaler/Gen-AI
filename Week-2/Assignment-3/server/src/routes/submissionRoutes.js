import { Router } from "express";

export function createSubmissionRoutes(submissionController) {
  const router = Router();
  router.post("/", submissionController.createSubmission);
  router.get("/", submissionController.listSubmissions);
  router.post("/:id/reviews", submissionController.generateReviewDraft);
  router.get("/:id/reviews", submissionController.listSubmissionReviews);
  return router;
}
