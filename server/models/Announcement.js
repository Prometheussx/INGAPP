const mongoose = require("mongoose");

const announcementSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  pinned: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

announcementSchema.index({ pinned: -1, createdAt: -1 });

module.exports = mongoose.model("Announcement", announcementSchema);
