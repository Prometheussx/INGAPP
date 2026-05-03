const express = require("express");
const Announcement = require("../models/Announcement");
const { auth, optionalAuth } = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");

const router = express.Router();

router.get("/", optionalAuth, async (req, res) => {
  const items = await Announcement.find()
    .populate("createdBy", "email displayName")
    .sort({ pinned: -1, createdAt: -1 })
    .limit(100);
  res.json(items);
});

router.post("/", auth, adminOnly, async (req, res) => {
  const { title, body, pinned = false } = req.body;
  if (!title || !body) return res.status(400).json({ message: "Başlık ve içerik zorunlu." });
  const created = await Announcement.create({
    title: String(title).trim(),
    body: String(body),
    pinned: !!pinned,
    createdBy: req.user._id,
  });
  req.app.locals.broadcastEvent("announcement_updated", { id: created._id, action: "created" });
  res.status(201).json(created);
});

router.delete("/:id", auth, adminOnly, async (req, res) => {
  await Announcement.findByIdAndDelete(req.params.id);
  req.app.locals.broadcastEvent("announcement_updated", { id: req.params.id, action: "deleted" });
  res.json({ ok: true });
});

module.exports = router;
