import mongoose from "mongoose";

export const MAX_TITLE_LENGTH = 100;

const conversationSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_TITLE_LENGTH,
    },
  },
  {
    timestamps: true,
    _id: false,
  }
);

conversationSchema.index({ updatedAt: -1 });

export const Conversation =
  mongoose.models.Conversation ||
  mongoose.model("Conversation", conversationSchema);
