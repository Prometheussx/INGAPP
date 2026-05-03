/** Sunucunun bildiği tüm rozetler (otomatik veya admin ile). ID’ler değişirse eski kullanıcı kayıtları bozulur — id’leri koruyun. */
const BADGES = [
  // Streak — otomatik
  { id: "streak_hot_7", label: "Ateş hattı", description: "7 gün üst üste aktif kalındığında.", emoji: "🔥" },
  { id: "streak_sonar_14", label: "İstikrar dalgası", description: "Streak zinciri veya en uzun rekor en az 14 gün oldu.", emoji: "〰️" },
  { id: "streak_echo_21", label: "Üç haftanın ritmi", description: "Streak zinciri veya en uzun rekor en az 21 gün oldu.", emoji: "📳" },
  { id: "streak_mount_30", label: "Kırkayak", description: "En uzun seri kaydın en az 30 güne çıktı.", emoji: "🏔️" },
  {
    id: "streak_legend_50",
    label: "50 gün ustası",
    description: "Streak'in en az 50 güne çıktı.",
    emoji: "🏅",
  },
  // XP — otomatik
  { id: "xp_mote_250", label: "Kıvılcım", description: "Toplam XP 250 veya üzeri.", emoji: "✴️" },
  { id: "xp_beam_800", label: "Işın takipçisi", description: "Toplam XP 800 veya üzeri.", emoji: "⚡" },
  { id: "xp_pulse_1800", label: "Nabız ustası", description: "Toplam XP 1.800 veya üzeri.", emoji: "💫" },
  { id: "xp_supernova_5000", label: "Süpernova", description: "Toplam XP 5.000 veya üzeri.", emoji: "🌟" },
  // Topluluk gönderileri — otomatik
  {
    id: "post_ray_1",
    label: "İlk ses",
    description: "Toplulukta ilk gönderiyi paylaştın.",
    emoji: "📣",
  },
  {
    id: "post_stream_12",
    label: "Söylem bendi",
    description: "En az 12 topluluk gönderisi.",
    emoji: "📝",
  },
  {
    id: "post_horizon_30",
    label: "Ufukta konuşan",
    description: "En az 30 topluluk gönderisi.",
    emoji: "🗣️",
  },
  {
    id: "community_star",
    label: "Topluluk yıldızı",
    description: "Gönderilerinde toplam 10 veya daha fazla beğeni aldın.",
    emoji: "⭐",
  },
  // Diğer otomatik
  {
    id: "quiz_perfect_star",
    label: "Hatasız kahraman",
    description: "Bir içerik alıştırmasında tüm soruları doğru cevapladın.",
    emoji: "✨",
  },
  {
    id: "member_year",
    label: "1 yıllık üye",
    description: "Hesabının üzerinden 365 gün geçti.",
    emoji: "🎂",
  },
  // CEFR — otomatik
  {
    id: "sentinel_b1",
    label: "B1 nöbetçisi",
    description: "Hedef dil seviyen B1 veya daha yüksek.",
    emoji: "🧭",
  },
  {
    id: "compass_a2",
    label: "A2 pusulası",
    description: "Hedef dil seviyen A2 veya daha yüksek.",
    emoji: "🧿",
  },
  {
    id: "cefr_climber_b2",
    label: "B2 yolcusu",
    description: "Hedef dil seviyen B2 veya daha yüksek.",
    emoji: "⛰️",
  },
  {
    id: "zenith_c1",
    label: "C1 zirvesi",
    description: "Hedef dil seviyen C1 veya daha yüksek.",
    emoji: "🏛️",
  },
  // Yalnızca admin ile (otomatik blokta işlenmez)
  {
    id: "honorary_guide",
    label: "Fahri rehber",
    description: "Topluluğa özel katkılardan seçilen onur rozeti.",
    emoji: "📚",
  },
  {
    id: "beta_companion",
    label: "Beta yol arkadaşı",
    description: "Erken deneme ve geri bildirimde bulunan üyeler.",
    emoji: "🛸",
  },
  {
    id: "duel_medalist_gold",
    label: "Düello altını",
    description: "Özel yarış veya etkinlikte birinci.",
    emoji: "🥇",
  },
  {
    id: "sapphire_patron",
    label: "Safir destekçi",
    description: "Platformu sürdürülebilir biçimde destekleyen üyeler.",
    emoji: "🔷",
  },
  {
    id: "lighthouse_leader",
    label: "Fener başı",
    description: "Kulüp veya çalışma grubu için rehberlik.",
    emoji: "🗼",
  },
  {
    id: "heart_of_eng",
    label: "Sibel Eng kalbi",
    description: "Ekip özel seçimi — topluluğun kalbi.",
    emoji: "💙",
  },
];

const CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];

function badgeById(id) {
  return BADGES.find((b) => b.id === id);
}

function cefrIndex(lv) {
  const i = CEFR_ORDER.indexOf(lv || "A1");
  return i >= 0 ? i : 0;
}

async function aggregatePostLikesForUser(UserId, Post) {
  const rows = await Post.find({ authorId: UserId }).select("likes").lean();
  return rows.reduce((acc, row) => acc + (Array.isArray(row.likes) ? row.likes.length : 0), 0);
}

/**
 * Rozet haklarını kontrol ederek User üzerinde `badgesEarned` güncellenir (idempotent).
 */
async function ensureBadgesForUser(User, Post, userId) {
  const user = await User.findById(userId);
  if (!user) return { earned: [], all: BADGES };

  const has = new Set((user.badgesEarned || []).map((x) => x.badgeId));
  const toAdd = [];
  const now = new Date();

  const streak = user.streak || 0;
  const longestStreak = user.longestStreak || 0;
  const streakMax = Math.max(streak, longestStreak);
  const rank = user.cefrLevel || "A1";

  const xpTotal = user.xp || 0;
  const xpTiers = [
    [250, "xp_mote_250"],
    [800, "xp_beam_800"],
    [1800, "xp_pulse_1800"],
    [5000, "xp_supernova_5000"],
  ];
  for (const [minXp, badgeId] of xpTiers) {
    if (xpTotal >= minXp && !has.has(badgeId)) {
      toAdd.push({ badgeId, unlockedAt: now });
      has.add(badgeId);
    }
  }

  if (longestStreak >= 50 && !has.has("streak_legend_50")) {
    toAdd.push({ badgeId: "streak_legend_50", unlockedAt: now });
    has.add("streak_legend_50");
  }
  if (streakMax >= 7 && !has.has("streak_hot_7")) {
    toAdd.push({ badgeId: "streak_hot_7", unlockedAt: now });
    has.add("streak_hot_7");
  }
  if (streakMax >= 14 && !has.has("streak_sonar_14")) {
    toAdd.push({ badgeId: "streak_sonar_14", unlockedAt: now });
    has.add("streak_sonar_14");
  }
  if (streakMax >= 21 && !has.has("streak_echo_21")) {
    toAdd.push({ badgeId: "streak_echo_21", unlockedAt: now });
    has.add("streak_echo_21");
  }
  if (longestStreak >= 30 && !has.has("streak_mount_30")) {
    toAdd.push({ badgeId: "streak_mount_30", unlockedAt: now });
    has.add("streak_mount_30");
  }

  try {
    const likes = await aggregatePostLikesForUser(userId, Post);
    if (likes >= 10 && !has.has("community_star")) {
      toAdd.push({ badgeId: "community_star", unlockedAt: now });
      has.add("community_star");
    }
  } catch {
    /* ignore */
  }

  try {
    const postCount = await Post.countDocuments({ authorId: userId });
    const postTier = [
      [1, "post_ray_1"],
      [12, "post_stream_12"],
      [30, "post_horizon_30"],
    ];
    for (const [minPosts, badgeId] of postTier) {
      if (postCount >= minPosts && !has.has(badgeId)) {
        toAdd.push({ badgeId, unlockedAt: now });
        has.add(badgeId);
      }
    }
  } catch {
    /* ignore */
  }

  const createdMs = user.createdAt ? new Date(user.createdAt).getTime() : Date.now();
  if (now.getTime() - createdMs >= 365 * 86400000 && !has.has("member_year")) {
    toAdd.push({ badgeId: "member_year", unlockedAt: now });
    has.add("member_year");
  }

  const ri = cefrIndex(rank);
  if (ri >= cefrIndex("B1") && !has.has("sentinel_b1")) {
    toAdd.push({ badgeId: "sentinel_b1", unlockedAt: now });
    has.add("sentinel_b1");
  }
  if (ri >= cefrIndex("A2") && !has.has("compass_a2")) {
    toAdd.push({ badgeId: "compass_a2", unlockedAt: now });
    has.add("compass_a2");
  }
  if (ri >= cefrIndex("B2") && !has.has("cefr_climber_b2")) {
    toAdd.push({ badgeId: "cefr_climber_b2", unlockedAt: now });
    has.add("cefr_climber_b2");
  }
  if (ri >= cefrIndex("C1") && !has.has("zenith_c1")) {
    toAdd.push({ badgeId: "zenith_c1", unlockedAt: now });
    has.add("zenith_c1");
  }

  if (toAdd.length) {
    user.badgesEarned = [...(user.badgesEarned || []), ...toAdd];
    await user.save();
  }

  const fresh = await User.findById(userId).lean();
  const earnedDetailed = (fresh.badgesEarned || [])
    .map((e) => {
      const def = badgeById(e.badgeId);
      return def
        ? { ...def, unlockedAt: e.unlockedAt }
        : {
            id: e.badgeId,
            label: e.badgeId,
            emoji: "🏷️",
            unlockedAt: e.unlockedAt,
          };
    })
    .filter(Boolean);

  return { earned: earnedDetailed, all: BADGES };
}

async function unlockBadge(User, userId, badgeId) {
  const def = badgeById(badgeId);
  if (!def) return false;
  const user = await User.findById(userId);
  if (!user) return false;
  const exists = (user.badgesEarned || []).some((x) => x.badgeId === badgeId);
  if (exists) return true;
  user.badgesEarned = [...(user.badgesEarned || []), { badgeId, unlockedAt: new Date() }];
  await user.save();
  return true;
}

async function revokeBadge(User, userId, badgeId) {
  const user = await User.findById(userId);
  if (!user) return false;
  const before = (user.badgesEarned || []).length;
  user.badgesEarned = (user.badgesEarned || []).filter((x) => x.badgeId !== badgeId);
  if (before === user.badgesEarned.length) return true;
  if (user.featuredBadgeId === badgeId) user.featuredBadgeId = "";
  await user.save();
  return true;
}

module.exports = {
  BADGES,
  badgeById,
  ensureBadgesForUser,
  unlockBadge,
  revokeBadge,
};
