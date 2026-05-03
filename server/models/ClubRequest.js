const mongoose = require("mongoose");

const clubRequestSchema = new mongoose.Schema({
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true },
  topic: { type: String, required: true, trim: true },
  reason: { type: String, required: true },
  description: { type: String, default: "" },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewNote: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  reviewedAt: { type: Date, default: null },
});

module.exports = mongoose.model("ClubRequest", clubRequestSchema);
