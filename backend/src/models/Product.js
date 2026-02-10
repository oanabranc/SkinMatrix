const mongoose = require("mongoose");

const usageSchema = new mongoose.Schema(
  {
    time: [{ type: String, enum: ["AM", "PM"] }],
    frequency: { type: String },
    notes: { type: String }
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    priceRon: { type: Number, required: true, min: 0 },

    category: { type: String, trim: true },

    skinTypes: [{ type: String, trim: true }],
    concerns: [{ type: String, trim: true }],
    conditions: [{ type: String, trim: true }],
    ingredients: [{ type: String, trim: true }],

    usage: usageSchema,
    details: { type: String, required: true }
  },
  { timestamps: true }
);


productSchema.index({
  name: "text",
  details: "text",
  category: "text",
  skinTypes: "text",
  concerns: "text",
  conditions: "text",
  ingredients: "text"
});

module.exports = mongoose.model("Product", productSchema);
