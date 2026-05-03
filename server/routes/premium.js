const express = require("express");
const PremiumPromoState = require("../models/PremiumPromoState");
const { auth } = require("../middleware/auth");

const router = express.Router();
const PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

async function loadOrCreate() {
  let doc = await PremiumPromoState.findById("singleton");
  if (!doc) {
    doc = await PremiumPromoState.create({
      _id: "singleton",
      periodStartAt: new Date(),
      clickCount: 0,
    });
  }
  return doc;
}

async function rolloverIfNeeded(doc) {
  const elapsed = Date.now() - doc.periodStartAt.getTime();
  if (elapsed >= PERIOD_MS) {
    doc.periodStartAt = new Date();
    doc.clickCount = 0;
    await doc.save();
    return true;
  }
  return false;
}

function promoPayload(doc) {
  const endsAt = new Date(doc.periodStartAt.getTime() + PERIOD_MS);
  return {
    clickCountThisPeriod: doc.clickCount,
    periodStartedAt: doc.periodStartAt,
    periodEndsAt: endsAt,
    msRemaining: Math.max(0, endsAt.getTime() - Date.now()),
  };
}

router.get("/promo-stats", async (_req, res) => {
  let doc = await loadOrCreate();
  await rolloverIfNeeded(doc);
  doc = await PremiumPromoState.findById("singleton");
  res.json(promoPayload(doc));
});

router.post("/demo-click", auth, async (_req, res) => {
  let doc = await loadOrCreate();
  await rolloverIfNeeded(doc);
  doc = await PremiumPromoState.findById("singleton");
  doc.clickCount += 1;
  await doc.save();
  const fresh = await PremiumPromoState.findById("singleton");
  req.app.locals.broadcastEvent("premium_promo_updated", {});
  res.json({
    ok: false,
    message:
      "Demo: ödeme şu anda devrede değil. İlgini kaydeden bir sayaç arka planda tutuluyor; tam sürümde buradan satın alma açılacak.",
    promo: promoPayload(fresh),
  });
});

module.exports = router;
