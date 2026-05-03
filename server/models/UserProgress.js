const mongoose = require("mongoose");

const userProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  contentId: { type: mongoose.Schema.Types.ObjectId, ref: "Content", required: true, index: true },
  unitId: { type: mongoose.Schema.Types.ObjectId, ref: "Unit", required: true, index: true },
  completedAt: { type: Date, default: Date.now },
  score: { type: Number, default: null },
  quizCorrectTotal: { type: Number, default: 0 },
  quizWrongTotal: { type: Number, default: 0 },
});

userProgressSchema.index({ userId: 1, contentId: 1 }, { unique: true });

module.exports = mongoose.model("UserProgress", userProgressSchema);
