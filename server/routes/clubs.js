const express = require("express");
const Club = require("../models/Club");
const ClubMember = require("../models/ClubMember");
const ClubRequest = require("../models/ClubRequest");
const Post = require("../models/Post");
const User = require("../models/User");
const { auth, optionalAuth } = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");

const router = express.Router();

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

router.get("/", optionalAuth, async (req, res) => {
  const search = String(req.query.search || "").trim();
  const filter = {};
  if (search) {
    const re = new RegExp(search.replace(/[-\\^$*+?.()|[\]{}]/g, "\\$&"), "i");
    filter.$or = [{ name: re }, { description: re }, { topic: re }];
  }
  const clubs = await Club.find(filter).sort({ memberCount: -1, createdAt: -1 }).lean();
  let mineSet = new Set();
  if (req.user) {
    const memberships = await ClubMember.find({ userId: req.user._id }).select("clubId").lean();
    mineSet = new Set(memberships.map((m) => String(m.clubId)));
  }
  res.json(
    clubs.map((c) => ({ ...c, isMember: mineSet.has(String(c._id)) }))
  );
});

router.get("/mine", auth, async (req, res) => {
  const memberships = await ClubMember.find({ userId: req.user._id }).populate("clubId").lean();
  const clubs = memberships
    .filter((m) => m.clubId)
    .map((m) => ({ ...m.clubId, role: m.role, joinedAt: m.joinedAt }));
  res.json(clubs);
});

router.get("/:id", optionalAuth, async (req, res) => {
  const club = await Club.findById(req.params.id).lean();
  if (!club) return res.status(404).json({ message: "Kulüp bulunamadı." });
  const owner = await User.findById(club.ownerId).select("email displayName").lean();
  let myRole = null;
  if (req.user) {
    const member = await ClubMember.findOne({ clubId: club._id, userId: req.user._id }).lean();
    myRole = member ? member.role : null;
  }
  res.json({ ...club, owner, myRole });
});

router.get("/:id/members", optionalAuth, async (req, res) => {
  const members = await ClubMember.find({ clubId: req.params.id })
    .populate("userId", "email displayName xp")
    .sort({ role: 1, joinedAt: 1 })
    .lean();
  res.json(
    members.map((m) => ({
      _id: m._id,
      role: m.role,
      joinedAt: m.joinedAt,
      user: m.userId,
    }))
  );
});

router.post("/:id/join", auth, async (req, res) => {
  const club = await Club.findById(req.params.id);
  if (!club) return res.status(404).json({ message: "Kulüp bulunamadı." });
  const exists = await ClubMember.findOne({ clubId: club._id, userId: req.user._id });
  if (exists) return res.json({ ok: true, alreadyMember: true });
  await ClubMember.create({ clubId: club._id, userId: req.user._id, role: "member" });
  club.memberCount = await ClubMember.countDocuments({ clubId: club._id });
  await club.save();
  req.app.locals.broadcastEvent("club_updated", { clubId: club._id });
  res.json({ ok: true });
});

router.post("/:id/leave", auth, async (req, res) => {
  const club = await Club.findById(req.params.id);
  if (!club) return res.status(404).json({ message: "Kulüp bulunamadı." });
  if (String(club.ownerId) === String(req.user._id))
    return res.status(400).json({ message: "Kulüp sahibi kulüpten çıkamaz." });
  await ClubMember.findOneAndDelete({ clubId: club._id, userId: req.user._id });
  club.memberCount = await ClubMember.countDocuments({ clubId: club._id });
  await club.save();
  req.app.locals.broadcastEvent("club_updated", { clubId: club._id });
  res.json({ ok: true });
});

router.delete("/:id/members/:memberUserId", auth, async (req, res) => {
  const club = await Club.findById(req.params.id);
  if (!club) return res.status(404).json({ message: "Kulüp bulunamadı." });
  const isOwner = String(club.ownerId) === String(req.user._id);
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin)
    return res.status(403).json({ message: "Yetkin yok." });
  if (String(club.ownerId) === String(req.params.memberUserId))
    return res.status(400).json({ message: "Sahibi atamaz." });
  await ClubMember.findOneAndDelete({ clubId: club._id, userId: req.params.memberUserId });
  club.memberCount = await ClubMember.countDocuments({ clubId: club._id });
  await club.save();
  req.app.locals.broadcastEvent("club_updated", { clubId: club._id });
  res.json({ ok: true });
});

router.delete("/:id", auth, async (req, res) => {
  const club = await Club.findById(req.params.id);
  if (!club) return res.status(404).json({ message: "Kulüp bulunamadı." });
  const isOwner = String(club.ownerId) === String(req.user._id);
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) return res.status(403).json({ message: "Yetkin yok." });
  await Promise.all([
    ClubMember.deleteMany({ clubId: club._id }),
    Post.deleteMany({ clubId: club._id }),
    club.deleteOne(),
  ]);
  req.app.locals.broadcastEvent("club_updated", { clubId: club._id, action: "deleted" });
  res.json({ ok: true });
});

// ─── Club Requests ───
router.post("/requests", auth, async (req, res) => {
  const { name, topic, reason, description } = req.body;
  if (!name || !topic || !reason)
    return res.status(400).json({ message: "Ad, konu ve gerekçe zorunludur." });
  const created = await ClubRequest.create({
    requestedBy: req.user._id,
    name: String(name).trim(),
    topic: String(topic).trim(),
    reason: String(reason).trim(),
    description: description ? String(description).trim() : "",
  });
  req.app.locals.broadcastEvent("club_request_updated", { id: created._id, action: "created" });
  res.status(201).json(created);
});

router.get("/requests/mine", auth, async (req, res) => {
  const items = await ClubRequest.find({ requestedBy: req.user._id }).sort({ createdAt: -1 });
  res.json(items);
});

router.get("/requests/all", auth, adminOnly, async (req, res) => {
  const status = req.query.status;
  const filter = status ? { status } : {};
  const items = await ClubRequest.find(filter)
    .populate("requestedBy", "email displayName")
    .sort({ status: 1, createdAt: -1 });
  res.json(items);
});

router.post("/requests/:id/approve", auth, adminOnly, async (req, res) => {
  const reqDoc = await ClubRequest.findById(req.params.id);
  if (!reqDoc) return res.status(404).json({ message: "Talep bulunamadı." });
  if (reqDoc.status !== "pending")
    return res.status(400).json({ message: "Bu talep zaten işlendi." });

  let slug = slugify(reqDoc.name);
  if (!slug) slug = `club-${Date.now()}`;
  let counter = 0;
  while (await Club.findOne({ slug })) {
    counter += 1;
    slug = `${slugify(reqDoc.name)}-${counter}`;
  }

  const club = await Club.create({
    name: reqDoc.name,
    slug,
    description: reqDoc.description || reqDoc.reason,
    topic: reqDoc.topic,
    ownerId: reqDoc.requestedBy,
    memberCount: 1,
  });
  await ClubMember.create({ clubId: club._id, userId: reqDoc.requestedBy, role: "owner" });
  reqDoc.status = "approved";
  reqDoc.reviewedBy = req.user._id;
  reqDoc.reviewedAt = new Date();
  await reqDoc.save();
  req.app.locals.broadcastEvent("club_updated", { clubId: club._id, action: "created" });
  req.app.locals.broadcastEvent("club_request_updated", { id: reqDoc._id, action: "approved" });
  res.json({ ok: true, club });
});

router.post("/requests/:id/reject", auth, adminOnly, async (req, res) => {
  const reqDoc = await ClubRequest.findById(req.params.id);
  if (!reqDoc) return res.status(404).json({ message: "Talep bulunamadı." });
  if (reqDoc.status !== "pending")
    return res.status(400).json({ message: "Bu talep zaten işlendi." });
  reqDoc.status = "rejected";
  reqDoc.reviewedBy = req.user._id;
  reqDoc.reviewedAt = new Date();
  reqDoc.reviewNote = String(req.body?.note || "");
  await reqDoc.save();
  req.app.locals.broadcastEvent("club_request_updated", { id: reqDoc._id, action: "rejected" });
  res.json({ ok: true });
});

module.exports = router;
