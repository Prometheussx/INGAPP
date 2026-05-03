const express = require("express");
const Unit = require("../models/Unit");
const Content = require("../models/Content");
const { auth, optionalAuth } = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");
const { assertStudentUnitAccess } = require("../utils/learningPath");

const router = express.Router();

router.get("/", optionalAuth, async (req, res) => {
  const filter = req.user?.role === "admin" ? {} : { published: true };
  const units = await Unit.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  const unitIds = units.map((unit) => unit._id);
  const counts = await Content.aggregate([
    { $match: { unitId: { $in: unitIds } } },
    { $group: { _id: "$unitId", count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((row) => [String(row._id), row.count]));
  res.json(units.map((unit) => ({ ...unit, contentCount: map.get(String(unit._id)) || 0 })));
});

router.get("/:unitId/can-access", auth, async (req, res) => {
  const chk = await assertStudentUnitAccess(
    req.user._id,
    req.user.role,
    req.params.unitId,
    req.user.cefrLevel
  );
  if (!chk.ok) return res.status(chk.status).json({ locked: true, message: chk.message });
  res.json({ locked: false, ok: true });
});

router.post("/", auth, adminOnly, async (req, res) => {
  const unit = await Unit.create(req.body);
  req.app.locals.broadcastEvent("unit_updated", { action: "created", unitId: unit._id });
  res.status(201).json(unit);
});

router.put("/:id", auth, adminOnly, async (req, res) => {
  const unit = await Unit.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!unit) return res.status(404).json({ message: "Ünite bulunamadı." });
  req.app.locals.broadcastEvent("unit_updated", { action: "updated", unitId: unit._id });
  res.json(unit);
});

router.delete("/:id", auth, adminOnly, async (req, res) => {
  const unit = await Unit.findByIdAndDelete(req.params.id);
  if (!unit) return res.status(404).json({ message: "Ünite bulunamadı." });
  await Content.deleteMany({ unitId: unit._id });
  req.app.locals.broadcastEvent("unit_updated", { action: "deleted", unitId: unit._id });
  res.json({ success: true });
});

module.exports = router;
