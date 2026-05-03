const mongoose = require("mongoose");

const progressEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: {
    type: String,
    enum: ["content_complete", "unit_complete", "post_create", "comment_create", "club_join", "login"],
    required: true,
  },
  contentId: { type: mongoose.Schema.Types.ObjectId, ref: "Content", default: null },
  unitId: { type: mongoose.Schema.Types.ObjectId, ref: "Unit", default: null },
  score: { type: Number, default: 0 },
  xp: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, index: true },
});

progressEventSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("ProgressEvent", progressEventSchema);
