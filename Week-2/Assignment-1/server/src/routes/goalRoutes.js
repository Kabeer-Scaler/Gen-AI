import { Router } from "express";

export function createGoalRoutes(goalController) {
  const router = Router();
  router.get("/", goalController.listGoals);
  router.get("/:id", goalController.getGoal);
  router.post("/", goalController.createGoal);
  router.patch("/:id", goalController.updateGoal);
  return router;
}
