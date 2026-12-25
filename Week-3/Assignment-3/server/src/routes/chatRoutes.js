import { Router } from "express";

export function createChatRoutes(chatController) {
  const router = Router();
  router.post("/tutor/chat", chatController.chat);
  router.post("/ai/chat", chatController.chat);
  router.get("/conversations", chatController.listConversations);
  router.get("/conversations/:id/messages", chatController.getConversationMessages);
  return router;
}
