import { Router } from "express";

export function createProfileRoutes(profileController) {
  const router = Router();
  router.post("/", profileController.createProfile);
  router.get("/", profileController.listProfiles);
  router.get("/:id/reviews", profileController.listProfileReviews);
  router.get("/:id/practice-sets", profileController.listProfilePracticeSets);
  return router;
}
