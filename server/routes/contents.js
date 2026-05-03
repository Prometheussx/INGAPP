const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const Unit = require("../models/Unit");
const Content = require("../models/Content");
const { auth, optionalAuth } = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");
const { assertStudentUnitAccess } = require("../utils/learningPath");

const router = express.Router();

function parseBase64(raw = "") {
  const match = raw.match(/^data:(.+?);base64,(.+)$/);
  if (!match) return { mime: "audio/wav", data: raw };
  return { mime: match[1], data: match[2] };
}

router.get("/:unitId/contents", optionalAuth, async (req, res) => {
  const unit = await Unit.findById(req.params.unitId).lean();
  if (!unit) return res.status(404).json({ message: "Ünite bulunamadı." });
  if (!unit.published && req.user?.role !== "admin") {
    return res.status(403).json({ message: "Bu üniteye erişim yok." });
  }
  if (req.user && req.user.role !== "admin") {
    const chk = await assertStudentUnitAccess(
      req.user._id,
      req.user.role,
      req.params.unitId,
      req.user.cefrLevel
    );
    if (!chk.ok) return res.status(chk.status).json({ message: chk.message });
  }
  const items = await Content.find({ unitId: req.params.unitId }).sort({ order: 1, createdAt: 1 });
  res.json(items);
});

router.post("/:unitId/contents", auth, adminOnly, async (req, res) => {
  const payload = { ...req.body, unitId: req.params.unitId };
  if (payload.data?.audioBase64) {
    const { mime, data } = parseBase64(payload.data.audioBase64);
    const bytes = Buffer.byteLength(data, "base64");
    if (bytes > 1024 * 1024) {
      const ext = mime.includes("mpeg") ? "mp3" : "wav";
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const filePath = path.join(__dirname, "..", "uploads", fileName);
      await fs.writeFile(filePath, Buffer.from(data, "base64"));
      payload.data.audioUrl = `/uploads/${fileName}`;
      payload.data.audioBase64 = "";
    }
  }
  const created = await Content.create(payload);
  req.app.locals.broadcastEvent("content_updated", {
    action: "created",
    unitId: req.params.unitId,
    contentId: created._id,
  });
  res.status(201).json(created);
});

router.put("/:unitId/contents/:id", auth, adminOnly, async (req, res) => {
  const updated = await Content.findOneAndUpdate(
    { _id: req.params.id, unitId: req.params.unitId },
    req.body,
    { new: true }
  );
  if (!updated) return res.status(404).json({ message: "İçerik bulunamadı." });
  req.app.locals.broadcastEvent("content_updated", {
    action: "updated",
    unitId: req.params.unitId,
    contentId: updated._id,
  });
  res.json(updated);
});

router.delete("/:unitId/contents/:id", auth, adminOnly, async (req, res) => {
  const deleted = await Content.findOneAndDelete({ _id: req.params.id, unitId: req.params.unitId });
  if (!deleted) return res.status(404).json({ message: "İçerik bulunamadı." });
  req.app.locals.broadcastEvent("content_updated", {
    action: "deleted",
    unitId: req.params.unitId,
    contentId: req.params.id,
  });
  res.json({ success: true });
});

module.exports = router;
