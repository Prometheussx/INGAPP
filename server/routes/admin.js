const express = require("express");
const { auth } = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");
const User = require("../models/User");
const Unit = require("../models/Unit");
const Content = require("../models/Content");
const Club = require("../models/Club");
const ClubRequest = require("../models/ClubRequest");
const Post = require("../models/Post");
const Report = require("../models/Report");
const { clampHearts, applyHeartRefills } = require("../utils/hearts");
const { badgeById, unlockBadge, revokeBadge } = require("../utils/badges");

const router = express.Router();

router.get("/stats", auth, adminOnly, async (req, res) => {
  const [users, banned, units, contents, clubs, pendingClubs, posts, openReports] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ banned: true }),
      Unit.countDocuments(),
      Content.countDocuments(),
      Club.countDocuments(),
      ClubRequest.countDocuments({ status: "pending" }),
      Post.countDocuments(),
      Report.countDocuments({ status: "open" }),
    ]);
  res.json({
    users,
    banned,
    units,
    contents,
    clubs,
    pendingClubs,
    posts,
    openReports,
  });
});

router.get("/users", auth, adminOnly, async (req, res) => {
  const search = String(req.query.search || "").trim();
  const filter = {};
  if (search) {
    const re = new RegExp(search.replace(/[-\\^$*+?.()|[\]{}]/g, "\\$&"), "i");
    filter.$or = [{ email: re }, { displayName: re }];
  }
  const users = await User.find(filter)
    .select(
      "email displayName role xp streak banned banReason bannedAt createdAt subscriptionTier badgesEarned"
    )
    .sort({ createdAt: -1 })
    .limit(200);
  res.json(users);
});

router.post("/users/:id/badges", auth, adminOnly, async (req, res) => {
  const badgeId = String(req.body?.badgeId || "");
  if (!badgeById(badgeId))
    return res.status(400).json({ message: "Geçersiz rozet." });
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  const ok = await unlockBadge(User, u._id, badgeId);
  if (!ok) return res.status(400).json({ message: "Rozet atanamadı." });
  req.app.locals.broadcastEvent("user_updated", { userId: u._id, action: "badges" });
  const fresh = await User.findById(u._id).select("badgesEarned").lean();
  res.json({ ok: true, badgesEarned: fresh.badgesEarned || [] });
});

router.delete("/users/:id/badges/:badgeId", auth, adminOnly, async (req, res) => {
  const badgeId = String(req.params.badgeId || "");
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  await revokeBadge(User, u._id, badgeId);
  req.app.locals.broadcastEvent("user_updated", { userId: u._id, action: "badges" });
  res.json({ ok: true });
});

router.post("/users/:id/ban", auth, adminOnly, async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  if (u.role === "admin")
    return res.status(400).json({ message: "Admin banlanamaz." });
  u.banned = true;
  u.banReason = String(req.body?.reason || "").slice(0, 500);
  u.bannedAt = new Date();
  await u.save();
  req.app.locals.broadcastEvent("user_updated", { userId: u._id, action: "banned" });
  res.json({ ok: true });
});

router.post("/users/:id/unban", auth, adminOnly, async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  u.banned = false;
  u.banReason = "";
  u.bannedAt = null;
  await u.save();
  req.app.locals.broadcastEvent("user_updated", { userId: u._id, action: "unbanned" });
  res.json({ ok: true });
});

const SUBSCRIPTION = ["free", "pro", "pro_plus"];

router.patch("/users/:id/subscription", auth, adminOnly, async (req, res) => {
  const tier = String(req.body?.subscriptionTier || "");
  if (!SUBSCRIPTION.includes(tier))
    return res.status(400).json({ message: "Geçersiz paket." });
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  if (u.role === "admin" && tier !== "free") {
    return res.status(400).json({ message: "Admin hesabında ücretli paket atanmaz." });
  }
  u.subscriptionTier = tier;
  applyHeartRefills(u);
  clampHearts(u);
  await u.save();
  req.app.locals.broadcastEvent("user_updated", { userId: u._id, action: "subscription" });
  res.json({
    ok: true,
    subscriptionTier: u.subscriptionTier,
  });
});

module.exports = router;
