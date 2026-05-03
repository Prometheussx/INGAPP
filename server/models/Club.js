const mongoose = require("mongoose");

const clubSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  slug: { type: String, required: true, unique: true, lowercase: true, index: true },
  description: { type: String, default: "" },
  topic: { type: String, default: "" },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  memberCount: { type: Number, default: 1 },
  banner: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
});

clubSchema.index({ memberCount: -1 });
clubSchema.index({ name: "text", description: "text", topic: "text" });

module.exports = mongoose.model("Club", clubSchema);
