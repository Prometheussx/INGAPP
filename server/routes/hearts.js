const express = require("express");
const User = require("../models/User");
const { auth } = require("../middleware/auth");
const {
  serializeHearts,
  applyHeartRefills,
  activateDailyUnlimited,
} = require("../utils/hearts");

const router = express.Router();

router.get("/", auth, async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  applyHeartRefills(user);
  await user.save();
  res.json(serializeHearts(user));
});

router.post("/unlimited-joker", auth, async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  applyHeartRefills(user);
  const r = activateDailyUnlimited(user);
  if (!r.ok) return res.status(400).json({ message: r.message });
  await user.save();
  req.app.locals.broadcastEvent("user_updated", { userId: user._id });
  res.json({ ok: true, ...serializeHearts(user) });
});

module.exports = router;
