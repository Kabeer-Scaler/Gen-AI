import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

// Compound index for chronological retrieval with deterministic _id tie-breaker
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export const Message =
  mongoose.models.Message || mongoose.model("Message", messageSchema);
