const mongoose = require("mongoose");

const clubMemberSchema = new mongoose.Schema({
  clubId: { type: mongoose.Schema.Types.ObjectId, ref: "Club", required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  role: { type: String, enum: ["owner", "member"], default: "member" },
  joinedAt: { type: Date, default: Date.now },
});

clubMemberSchema.index({ clubId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("ClubMember", clubMemberSchema);
