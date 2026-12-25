import { Router } from "express";

export function createTutorRoutes(tutorController) {
  const router = Router();
  router.post("/stateless", tutorController.statelessChat);
  router.post("/chat", tutorController.chat);
  router.delete("/conversations/:id", tutorController.clearConversation);
  return router;
}
