import { Router } from "express";

export function createRubricRoutes(rubricController) {
  const router = Router();
  router.get("/", rubricController.listRubrics);
  router.post("/", rubricController.createRubric);
  return router;
}
