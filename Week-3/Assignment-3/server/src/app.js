import express from "express";
import cors from "cors";
import { Conversation } from "./models/Conversation.js";
import { Message } from "./models/Message.js";
import { createLLMService } from "./services/llmService.js";
import { createConversationRepository } from "./services/conversationRepository.js";
import { createChatController } from "./controllers/chatController.js";
import { createChatRoutes } from "./routes/chatRoutes.js";
import { AppError } from "./utils/errors.js";

export function createApp(options = {}) {
  const app = express();

  const ConversationModel = options.ConversationModel ?? Conversation;
  const MessageModel = options.MessageModel ?? Message;
  const llmService = options.llmService ?? createLLMService(options.llmOptions);
  const conversationRepo =
    options.conversationRepo ??
    createConversationRepository({ ConversationModel, MessageModel });

  app.use(
    cors({
      origin: options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "*",
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "persistent-conversation-history" });
  });

  const chatController = createChatController({ llmService, conversationRepo });
  app.use("/api", createChatRoutes(chatController));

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
      error: "Database or internal server error.",
      code: "INTERNAL_ERROR",
    });
  });

  return app;
}
