const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["admin", "user"], default: "user" },
  displayName: { type: String, default: "" },
  avatarColor: { type: String, default: "" },
  xp: { type: Number, default: 0, index: true },
  streak: { type: Number, default: 0 },
  longestStreak: { type: Number, default: 0 },
  lastActiveDate: { type: String, default: "" },
  subscriptionTier: { type: String, enum: ["free", "pro", "pro_plus"], default: "free" },
  hearts: { type: Number, default: 10 },
  nextHeartAt: { type: Date, default: null },
  unlimitedHeartsUntil: { type: Date, default: null },
  infinityUsesThisMonth: { type: Number, default: 0 },
  infinityUsesMonthKey: { type: String, default: "" },
  /** Mağaza XP boost (tamamlanan içerik XP’si için çarpan süresi) */
  shopXpBoostUntil: { type: Date, default: null },
  bio: { type: String, default: "", maxlength: 500 },
  featuredBadgeId: { type: String, default: "" },
  badgesEarned: [
    {
      badgeId: { type: String, required: true },
      unlockedAt: { type: Date, default: Date.now },
    },
  ],
  banned: { type: Boolean, default: false },
  banReason: { type: String, default: "" },
  bannedAt: { type: Date, default: null },
  cefrLevel: { type: String, enum: ["A1", "A2", "B1", "B2", "C1", "C2"], default: "B1" },
  createdAt: { type: Date, default: Date.now },
});

userSchema.virtual("name").get(function () {
  return this.displayName || (this.email ? this.email.split("@")[0] : "Kullanıcı");
});

userSchema.set("toJSON", { virtuals: true });
userSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("User", userSchema);
