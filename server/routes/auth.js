const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const User = require("../models/User");
const { auth } = require("../middleware/auth");
const { applyHeartRefills, serializeHearts } = require("../utils/hearts");

const router = express.Router();

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];
const SUBSCRIPTION = ["free", "pro", "pro_plus"];

function userSessionPayload(doc) {
  const o = doc.toObject({ virtuals: true });
  delete o.password;
  return {
    id: doc._id,
    email: o.email,
    role: o.role,
    displayName: o.displayName,
    xp: o.xp,
    streak: o.streak,
    longestStreak: o.longestStreak,
    cefrLevel: o.cefrLevel,
    subscriptionTier: o.subscriptionTier || "free",
    bio: o.bio || "",
    featuredBadgeId: o.featuredBadgeId || "",
    badgesEarned: o.badgesEarned || [],
    heartsState: serializeHearts(doc),
  };
}

router.post(
  "/register",
  [body("email").isEmail(), body("password").isLength({ min: 6 })],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      const exists = await User.findOne({ email: req.body.email.toLowerCase() });
      if (exists) return res.status(409).json({ message: "Bu e-posta zaten kayıtlı." });

      const hashed = await bcrypt.hash(req.body.password, 10);
      const level = req.body.cefrLevel;
      const okLevel = CEFR.includes(level) ? level : "B1";
      const user = await User.create({
        email: req.body.email.toLowerCase(),
        password: hashed,
        role: req.body.role === "admin" ? "admin" : "user",
        displayName: req.body.displayName ? String(req.body.displayName).trim().slice(0, 60) : "",
        cefrLevel: okLevel,
      });
      applyHeartRefills(user);
      await user.save();
      res.status(201).json(userSessionPayload(user));
    } catch (error) {
      res.status(500).json({ message: "Kayıt sırasında hata oluştu." });
    }
  }
);

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: "Email ve şifre zorunludur." });

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ message: "Geçersiz bilgiler." });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: "Geçersiz bilgiler." });

    if (user.banned) return res.status(403).json({ message: "Hesabın askıya alınmış." });

    applyHeartRefills(user);
    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      token,
      user: userSessionPayload(user),
    });
  } catch (error) {
    res.status(500).json({ message: "Giriş sırasında hata oluştu." });
  }
});

router.get("/me", auth, async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  applyHeartRefills(user);
  await user.save();
  const o = user.toObject({ virtuals: true });
  delete o.password;
  res.json({ ...o, heartsState: serializeHearts(user) });
});

router.patch("/me", auth, async (req, res) => {
  try {
    const updates = {};
    if (typeof req.body.displayName === "string")
      updates.displayName = req.body.displayName.trim().slice(0, 60);
    if (typeof req.body.cefrLevel === "string" && CEFR.includes(req.body.cefrLevel))
      updates.cefrLevel = req.body.cefrLevel;
    if (typeof req.body.bio === "string") updates.bio = String(req.body.bio || "").slice(0, 500);
    if (typeof req.body.subscriptionTier === "string" && SUBSCRIPTION.includes(req.body.subscriptionTier))
      updates.subscriptionTier = req.body.subscriptionTier;

    let next = await User.findById(req.user._id);
    if (!next) return res.status(404).json({ message: "Kullanıcı bulunamadı." });

    if (typeof req.body.featuredBadgeId === "string") {
      const trimmed = req.body.featuredBadgeId.trim();
      if (!trimmed) updates.featuredBadgeId = "";
      else {
        const earned = new Set((next.badgesEarned || []).map((b) => b.badgeId));
        if (!earned.has(trimmed))
          return res.status(400).json({ message: "Bu rozeti henüz kazanmadın." });
        updates.featuredBadgeId = trimmed;
      }
    }

    if (Object.keys(updates).length) {
      Object.assign(next, updates);
      await next.save();
    }

    applyHeartRefills(next);
    await next.save();

    const o = next.toObject({ virtuals: true });
    delete o.password;
    res.json({ ...o, heartsState: serializeHearts(next) });
  } catch {
    res.status(500).json({ message: "Profil güncellenemedi." });
  }
});

router.post("/change-password", auth, async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  if (!currentPassword) return res.status(400).json({ message: "Mevcut şifre gereklidir." });
  if (newPassword.length < 6) return res.status(400).json({ message: "Yeni şifre en az 6 karakter olmalıdır." });
  if (newPassword === currentPassword)
    return res.status(400).json({ message: "Yeni şifre eskisi ile aynı olamaz." });
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) return res.status(401).json({ message: "Mevcut şifre doğru değil." });
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.json({ message: "Şifre güncellendi." });
  } catch {
    res.status(500).json({ message: "Şifre güncellenemedi." });
  }
});

module.exports = router;
