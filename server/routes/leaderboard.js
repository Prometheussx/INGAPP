const express = require("express");
const ProgressEvent = require("../models/ProgressEvent");
const User = require("../models/User");
const { optionalAuth } = require("../middleware/auth");

const router = express.Router();

function startOfPeriod(period) {
  const now = new Date();
  if (period === "weekly") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }
  if (period === "monthly") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  if (period === "daily") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  return null;
}

router.get("/", optionalAuth, async (req, res) => {
  const period = String(req.query.period || "weekly");
  const limit = Math.min(50, Number(req.query.limit) || 10);

  if (period === "alltime") {
    const users = await User.find({ banned: { $ne: true } })
      .sort({ xp: -1 })
      .limit(limit)
      .select("email displayName xp streak longestStreak")
      .lean();
    return res.json({
      period,
      entries: users.map((u, i) => ({
        rank: i + 1,
        userId: u._id,
        name: u.displayName || (u.email ? u.email.split("@")[0] : "Kullanıcı"),
        xp: u.xp || 0,
        streak: u.streak || 0,
      })),
    });
  }

  const since = startOfPeriod(period) || startOfPeriod("weekly");
  const agg = await ProgressEvent.aggregate([
    { $match: { createdAt: { $gte: since }, xp: { $gt: 0 } } },
    {
      $group: {
        _id: "$userId",
        xp: { $sum: "$xp" },
        completions: {
          $sum: { $cond: [{ $eq: ["$type", "content_complete"] }, 1, 0] },
        },
        avgScore: { $avg: "$score" },
      },
    },
    { $sort: { xp: -1 } },
    { $limit: limit },
  ]);

  const userIds = agg.map((a) => a._id);
  const users = await User.find({ _id: { $in: userIds }, banned: { $ne: true } })
    .select("email displayName streak")
    .lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  const entries = agg
    .filter((a) => userMap.has(String(a._id)))
    .map((a, i) => {
      const u = userMap.get(String(a._id));
      return {
        rank: i + 1,
        userId: a._id,
        name: u.displayName || (u.email ? u.email.split("@")[0] : "Kullanıcı"),
        xp: a.xp,
        completions: a.completions,
        averageScore: Math.round(a.avgScore || 0),
        streak: u.streak || 0,
      };
    });

  res.json({ period, entries });
});

module.exports = router;
