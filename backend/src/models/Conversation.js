const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "User",
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: "Conversation participants must be 2 users",
      },
    },
    lastMessageAt: { type: Date, default: null, index: true },
    lastMessagePreview: { type: String, default: "" },
  },
  { timestamps: true }
);

conversationSchema.index({ 'participants.0': 1, 'participants.1': 1 }, { unique: true });
module.exports = mongoose.model("Conversation", conversationSchema);
