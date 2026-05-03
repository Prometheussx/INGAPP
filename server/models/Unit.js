const mongoose = require("mongoose");

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const unitSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  level: { type: String, enum: LEVELS, default: "B1", index: true },
  order: { type: Number, default: 0 },
  published: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Unit", unitSchema);
module.exports.CEFR_LEVELS = LEVELS;
