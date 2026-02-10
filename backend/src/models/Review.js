const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      default: "Utilizator",
      trim: true,
      maxlength: 120,
    },
    avatarDataUrl: {
      type: String,
      default: "",
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1200,
    },

    // 1..5 stars
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 5,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Review", reviewSchema);
