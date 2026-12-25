import { Router } from "express";

export function createPracticeRoutes(practiceController) {
  const router = Router();
  router.post("/generate", practiceController.generatePracticeSet);
  router.post("/review", practiceController.reviewAnswer);
  return router;
}
