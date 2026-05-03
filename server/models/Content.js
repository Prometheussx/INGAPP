const mongoose = require("mongoose");

const contentSchema = new mongoose.Schema({
  unitId: { type: mongoose.Schema.Types.ObjectId, ref: "Unit", required: true, index: true },
  type: {
    type: String,
    enum: ["listening", "reading", "writing"],
    required: true,
  },
  title: { type: String, required: true, trim: true },
  order: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
});

module.exports = mongoose.model("Content", contentSchema);
