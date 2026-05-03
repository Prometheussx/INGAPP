const express = require("express");
const User = require("../models/User");
const ShopPromoState = require("../models/ShopPromoState");
const { auth } = require("../middleware/auth");
const { serializeHearts, applyHeartRefills } = require("../utils/hearts");

const router = express.Router();
const PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

/** Katalog genişlemeye uygun tutulabilir ($ / etki süresi gösterim). */
const SHOP_ITEMS = [
  {
    id: "joker_unlimited_hearts",
    title: "Sınırsız kalp",
    subtitle: "Yanlış cevaplarda kalp düşmez",
    description: `${45} dk boyunca sınavda kalplerin eksilmez.`,
    priceLabel: "$1",
    purchaseMinutesHeart: 45,
  },
  {
    id: "joker_xp_boost",
    title: "XP Boost",
    subtitle: "Tamamlanan içeriklerde XP iki katı",
    description: `Satın alındıktan sonra ${2} saat sürecek şekilde kazanılan XP çarpılır.`,
    priceLabel: "$5",
    purchaseHoursXp: 2,
  },
];

function catalogForClient() {
  return SHOP_ITEMS.map(({ id, title, subtitle, description, priceLabel }) => ({
    id,
    title,
    subtitle,
    description,
    priceLabel,
  }));
}

function itemDef(id) {
  return SHOP_ITEMS.find((x) => x.id === id);
}

async function loadOrCreateShopCounters() {
  let doc = await ShopPromoState.findById("singleton");
  if (!doc) {
    doc = await ShopPromoState.create({ _id: "singleton", periodStartAt: new Date(), clicks: {} });
  }
  return doc;
}

async function rolloverIfNeeded(doc) {
  const elapsed = Date.now() - doc.periodStartAt.getTime();
  if (elapsed >= PERIOD_MS) {
    doc.periodStartAt = new Date();
    doc.clicks = {};
    await doc.save();
    return true;
  }
  return false;
}

function promoPayload(doc) {
  const clicks = doc.clicks && typeof doc.clicks === "object" ? doc.clicks : {};
  return {
    clicksThisPeriodByItem: { ...clicks },
    periodEndsAt: new Date(doc.periodStartAt.getTime() + PERIOD_MS),
    msRemaining: Math.max(0, doc.periodStartAt.getTime() + PERIOD_MS - Date.now()),
  };
}

function extendUnlimitedHearts(userDoc, extraMinutes, maxWallHoursFromNow = 48) {
  const now = Date.now();
  let base = now;
  if (userDoc.unlimitedHeartsUntil && new Date(userDoc.unlimitedHeartsUntil).getTime() > now) {
    base = new Date(userDoc.unlimitedHeartsUntil).getTime();
  }
  const capEnd = now + maxWallHoursFromNow * 3600000;
  const nextMs = Math.min(base + extraMinutes * 60000, capEnd);
  userDoc.unlimitedHeartsUntil = new Date(nextMs);
}

function extendXpBoost(userDoc, hours, maxAheadFromNowHours = 8) {
  const now = Date.now();
  let base = now;
  if (userDoc.shopXpBoostUntil && new Date(userDoc.shopXpBoostUntil).getTime() > now) {
    base = new Date(userDoc.shopXpBoostUntil).getTime();
  }
  userDoc.shopXpBoostUntil = new Date(
    Math.min(base + hours * 3600000, now + maxAheadFromNowHours * 3600000)
  );
}

router.get("/catalog", (_req, res) => {
  res.json({ items: catalogForClient() });
});

router.get("/demo-stats", async (_req, res) => {
  let doc = await loadOrCreateShopCounters();
  await rolloverIfNeeded(doc);
  doc = await ShopPromoState.findById("singleton");
  res.json(promoPayload(doc));
});

router.post("/purchase-demo", auth, async (req, res) => {
  const itemId = String(req.body?.itemId || "");
  const def = itemDef(itemId);
  if (!def) return res.status(400).json({ message: "Geçersiz ürün." });

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: "Kullanıcı yok." });
  applyHeartRefills(user);

  if (itemId === "joker_unlimited_hearts") {
    extendUnlimitedHearts(user, def.purchaseMinutesHeart);
  } else if (itemId === "joker_xp_boost") {
    extendXpBoost(user, def.purchaseHoursXp);
  }

  await user.save();

  let ctr = await loadOrCreateShopCounters();
  await rolloverIfNeeded(ctr);
  ctr = await ShopPromoState.findById("singleton");
  const clicks =
    ctr.clicks && typeof ctr.clicks === "object" ? { ...ctr.clicks } : {};
  clicks[itemId] = Number(clicks[itemId] || 0) + 1;
  ctr.clicks = clicks;
  ctr.markModified("clicks");
  await ctr.save();

  req.app.locals.broadcastEvent("shop_demo_updated", {});
  req.app.locals.broadcastEvent("user_updated", { userId: user._id, action: "shop" });

  res.json({
    ok: false,
    message:
      "Demo ödeme: gerçek ücret kesilmez. Joker hakların hesabına uygulanır; kampanya istatistiği güncellenir.",
    perk: {
      unlimitedHeartsUntil:
        user.unlimitedHeartsUntil && new Date(user.unlimitedHeartsUntil).getTime() > Date.now()
          ? user.unlimitedHeartsUntil
          : null,
      shopXpBoostUntil:
        user.shopXpBoostUntil && new Date(user.shopXpBoostUntil).getTime() > Date.now()
          ? user.shopXpBoostUntil
          : null,
    },
    promo: promoPayload(await ShopPromoState.findById("singleton")),
    hearts: serializeHearts(user),
  });
});

module.exports = router;
