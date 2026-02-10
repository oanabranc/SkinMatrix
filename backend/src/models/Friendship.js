const mongoose = require("mongoose");

const friendshipSchema = new mongoose.Schema(
  {
    users: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "User",
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: "Friendship users must be an array of 2 user ids",
      },
    },
  },
  { timestamps: true }
);

// Unique pair (store sorted ids)
friendshipSchema.index({ 'users.0': 1, 'users.1': 1 }, { unique: true });
module.exports = mongoose.model("Friendship", friendshipSchema);
