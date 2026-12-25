import { Router } from "express";

export function createReviewRoutes(reviewController) {
  const router = Router();
  router.patch("/:id/approve", reviewController.approveReview);
  return router;
}
