const TIERS = {
  free: { maxHearts: 10, refillMinutes: 30 },
  pro: { maxHearts: 20, refillMinutes: 10 },
  pro_plus: { maxHearts: 50, refillMinutes: 5 },
};

function tierConfig(tier) {
  return TIERS[tier] || TIERS.free;
}

function monthlyKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function endOfCalendarDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function isUnlimited(user) {
  const u = user.unlimitedHeartsUntil;
  if (!u) return false;
  return new Date(u).getTime() > Date.now();
}

/** DB'den gelen dokümanda kullanılan ay bazlı sıfırlama (sonsuz kalp hakları). */
function syncInfinityMonth(user) {
  const key = monthlyKey();
  if (user.infinityUsesMonthKey !== key) {
    user.infinityUsesMonthKey = key;
    user.infinityUsesThisMonth = 0;
  }
}

function applyHeartRefills(userDoc) {
  if (isUnlimited(userDoc)) return;
  const cfg = tierConfig(userDoc.subscriptionTier);
  const max = cfg.maxHearts;
  const intervalMs = cfg.refillMinutes * 60 * 1000;
  let now = Date.now();
  while (userDoc.hearts < max && userDoc.nextHeartAt && new Date(userDoc.nextHeartAt).getTime() <= now) {
    userDoc.hearts += 1;
    if (userDoc.hearts >= max) {
      userDoc.nextHeartAt = null;
      break;
    }
    userDoc.nextHeartAt = new Date(new Date(userDoc.nextHeartAt).getTime() + intervalMs);
    now = Date.now();
  }
}

function clampHearts(userDoc) {
  const cfg = tierConfig(userDoc.subscriptionTier);
  const max = cfg.maxHearts;
  if (userDoc.hearts > max) userDoc.hearts = max;
  if (!Number.isFinite(userDoc.hearts) || userDoc.hearts < 0) userDoc.hearts = 0;
}

/**
 * Wrong answer → 1 kalp (sınırsız modda değişmez).
 * @returns {{ ok: boolean, blocked?: boolean }}
 */
function loseHeartForWrongAnswer(userDoc) {
  applyHeartRefills(userDoc);
  clampHearts(userDoc);
  if (isUnlimited(userDoc)) return { ok: true };

  const cfg = tierConfig(userDoc.subscriptionTier);
  const max = cfg.maxHearts;
  if (userDoc.hearts <= 0) return { ok: false, blocked: true };

  const wasFull = userDoc.hearts >= max;
  userDoc.hearts -= 1;
  userDoc.hearts = Math.max(0, userDoc.hearts);

  if (userDoc.hearts >= max) {
    userDoc.nextHeartAt = null;
  } else if (wasFull || !userDoc.nextHeartAt) {
    userDoc.nextHeartAt = new Date(Date.now() + cfg.refillMinutes * 60 * 1000);
  }
  return { ok: true };
}

function rewardOneHeart(userDoc) {
  applyHeartRefills(userDoc);
  const cfg = tierConfig(userDoc.subscriptionTier);
  const max = cfg.maxHearts;
  if (userDoc.hearts >= max) return false;
  userDoc.hearts += 1;
  if (userDoc.hearts >= max) userDoc.nextHeartAt = null;
  return true;
}

/** Pro+ günlük sınırsız joker (ayda 4 kullanım). */
function activateDailyUnlimited(userDoc) {
  syncInfinityMonth(userDoc);
  const limit = tierConfig(userDoc.subscriptionTier);
  const maxMonthly = userDoc.subscriptionTier === "pro_plus" ? 4 : 0;
  if (maxMonthly <= 0) return { ok: false, message: "Pro+ gereklidir." };
  if (userDoc.infinityUsesThisMonth >= maxMonthly)
    return { ok: false, message: "Bu ay son sınır kullanılmış joker hakları kullanılmış." };

  userDoc.infinityUsesThisMonth += 1;
  userDoc.unlimitedHeartsUntil = endOfCalendarDay();
  return { ok: true };
}

function serializeHearts(userDoc) {
  applyHeartRefills(userDoc);
  clampHearts(userDoc);
  const cfg = tierConfig(userDoc.subscriptionTier);
  const unlimitedUntil = userDoc.unlimitedHeartsUntil;
  syncInfinityMonth(userDoc);
  return {
    hearts: userDoc.hearts,
    maxHearts: cfg.maxHearts,
    refillMinutes: cfg.refillMinutes,
    nextHeartAt: userDoc.hearts >= cfg.maxHearts ? null : userDoc.nextHeartAt,
    unlimitedUntil:
      unlimitedUntil && new Date(unlimitedUntil).getTime() > Date.now() ? unlimitedUntil : null,
    subscriptionTier: userDoc.subscriptionTier || "free",
    infinityUsesThisMonth: userDoc.infinityUsesThisMonth ?? 0,
    infinityMonthlyCap: userDoc.subscriptionTier === "pro_plus" ? 4 : 0,
  };
}

module.exports = {
  TIERS,
  tierConfig,
  monthlyKey,
  isUnlimited,
  applyHeartRefills,
  loseHeartForWrongAnswer,
  rewardOneHeart,
  activateDailyUnlimited,
  serializeHearts,
  clampHearts,
  syncInfinityMonth,
};
