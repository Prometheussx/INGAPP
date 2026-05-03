const mongoose = require("mongoose");

const postSchema = new mongoose.Schema({
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  scope: { type: String, enum: ["community", "club"], default: "community", index: true },
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "Club", default: null, index: true },
  title: { type: String, default: "" },
  body: { type: String, required: true },
  likes: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  commentCount: { type: Number, default: 0 },
  isHidden: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

postSchema.index({ scope: 1, clubId: 1, createdAt: -1 });

module.exports = mongoose.model("Post", postSchema);
