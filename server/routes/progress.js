const express = require("express");
const UserProgress = require("../models/UserProgress");
const ProgressEvent = require("../models/ProgressEvent");
const Content = require("../models/Content");
const User = require("../models/User");
const Post = require("../models/Post");
const { auth } = require("../middleware/auth");
const { recordEventAndUpdateUser } = require("../utils/progress");
const {
  buildLearningPathSummaries,
  assertStudentUnitAccess,
  buildRoadmap,
} = require("../utils/learningPath");
const {
  serializeHearts,
  applyHeartRefills,
  loseHeartForWrongAnswer,
  rewardOneHeart,
  isUnlimited,
} = require("../utils/hearts");
const { ensureBadgesForUser, unlockBadge } = require("../utils/badges");

const router = express.Router();

router.get("/", auth, async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.unitId) filter.unitId = req.query.unitId;
  const progress = await UserProgress.find(filter).sort({ completedAt: -1 });
  res.json(progress);
});

router.post("/question-result", auth, async (req, res) => {
  const { unitId, contentId, correct } = req.body;
  const okCorrect = !!correct;

  const access = await assertStudentUnitAccess(
    req.user._id,
    req.user.role,
    unitId,
    req.user.cefrLevel
  );
  if (!access.ok) return res.status(access.status).json({ message: access.message });

  const belongs = await Content.findOne({ _id: contentId, unitId });
  if (!belongs) return res.status(400).json({ message: "İçerik bu üniteye ait değil." });

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: "Kullanıcı yok." });
  applyHeartRefills(user);

  let lostHeart = false;
  if (!okCorrect && !isUnlimited(user)) {
    const r = loseHeartForWrongAnswer(user);
    if (!r.ok || r.blocked) {
      await user.save();
      return res.status(403).json({
        message: "Kalp kalmadı; bir süre sonra tekrar dene veya Pro+ günlük sınırsız jokerini kullan.",
        lostHeart: false,
        blocked: true,
        ...serializeHearts(user),
      });
    }
    lostHeart = true;
  }

  await user.save();

  req.app.locals.broadcastEvent("progress_updated", { userId: user._id });

  res.json({
    ok: true,
    ...serializeHearts(user),
    lostHeart,
    gainedXp: 0,
  });
});

router.post("/", auth, async (req, res) => {
  const {
    contentId,
    unitId,
    score,
    quizCorrect,
    quizWrong,
    lessonWriting,
  } = req.body;

  if (!contentId || !unitId)
    return res.status(400).json({ message: "contentId ve unitId zorunludur." });

  const access = await assertStudentUnitAccess(
    req.user._id,
    req.user.role,
    unitId,
    req.user.cefrLevel
  );
  if (!access.ok) return res.status(access.status).json({ message: access.message });

  const belongs = await Content.findOne({ _id: contentId, unitId });
  if (!belongs) return res.status(400).json({ message: "İçerik bu üniteye ait değil." });

  const numericScore = Math.min(100, Math.max(0, Number(score) || 0));

  let qc =
    quizCorrect !== undefined ? Math.min(999, Math.max(0, Number(quizCorrect) || 0)) : null;
  let qw = quizWrong !== undefined ? Math.min(999, Math.max(0, Number(quizWrong) || 0)) : null;

  const existing = await UserProgress.findOne({
    userId: req.user._id,
    contentId,
  });

  const doc = await UserProgress.findOneAndUpdate(
    { userId: req.user._id, contentId },
    {
      userId: req.user._id,
      contentId,
      unitId,
      completedAt: new Date(),
      score: numericScore,
      ...(qc !== null && { quizCorrectTotal: qc }),
      ...(qw !== null && { quizWrongTotal: qw }),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const userFresh = await User.findById(req.user._id);
  applyHeartRefills(userFresh);

  let xp;
  if (!existing) {
    xp = 20 + Math.round(numericScore * 0.5);
  } else {
    const improvement = numericScore - (existing.score || 0);
    xp = improvement > 0 ? Math.round(improvement * 0.4) : 0;
  }

  if (lessonWriting === true && numericScore < 60) {
    if (!isUnlimited(userFresh)) loseHeartForWrongAnswer(userFresh);
    await userFresh.save();
  }

  await recordEventAndUpdateUser(req.user._id, {
    type: "content_complete",
    contentId,
    unitId,
    score: numericScore,
    xp,
  });

  if (!existing && qc !== null && qw !== null && qc > 0 && qw === 0 && !lessonWriting) {
    rewardOneHeart(userFresh);
    await unlockBadge(User, req.user._id, "quiz_perfect_star");
  }

  await userFresh.save();

  const unitContents = await Content.find({ unitId }).select("_id");
  const completedCount = await UserProgress.countDocuments({
    userId: req.user._id,
    unitId,
    contentId: { $in: unitContents.map((c) => c._id) },
  });
  if (completedCount === unitContents.length && unitContents.length > 0 && !existing) {
    await recordEventAndUpdateUser(req.user._id, {
      type: "unit_complete",
      unitId,
      xp: 100,
    });
    req.app.locals.broadcastEvent("unit_completed", {
      userId: req.user._id,
      unitId,
    });
  }

  await ensureBadgesForUser(User, Post, req.user._id);

  req.app.locals.broadcastEvent("progress_updated", {
    userId: req.user._id,
    unitId,
    contentId,
  });

  const uOut = await User.findById(req.user._id);
  res.status(201).json({
    ...doc.toObject(),
    gainedXp: xp,
    heartsState: serializeHearts(uOut),
  });
});

router.get("/summary", auth, async (req, res) => {
  const userId = req.user._id;

  await ensureBadgesForUser(User, Post, userId);

  let userFresh = await User.findById(userId);
  applyHeartRefills(userFresh);
  await userFresh.save();

  userFresh = await User.findById(userId).lean();
  const cefr = userFresh.cefrLevel || "B1";

  const learningPath = await buildLearningPathSummaries(userId, cefr);
  const roadmap = await buildRoadmap(userId, cefr);
  const summaries = learningPath.units;
  const totalUnits = summaries.length;
  const completedUnits = summaries.filter((u) => u.done).length;
  const incomplete = summaries.filter((u) => !u.done);

  const levelUnitIdSet = new Set(summaries.map((u) => String(u._id)));

  const now = new Date();
  const startWeek = new Date(now);
  startWeek.setHours(0, 0, 0, 0);
  startWeek.setDate(startWeek.getDate() - ((startWeek.getDay() + 6) % 7));
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startDay = new Date(now);
  startDay.setHours(0, 0, 0, 0);

  const events = await ProgressEvent.find({
    userId,
    createdAt: { $gte: startMonth },
  }).lean();

  const stats = (since) => {
    const filtered = events.filter((e) => new Date(e.createdAt) >= since);
    const completionEvents = filtered.filter(
      (e) =>
        e.type === "content_complete" &&
        e.unitId &&
        levelUnitIdSet.has(String(e.unitId))
    );
    const totalScore = completionEvents.reduce((acc, e) => acc + (e.score || 0), 0);
    const avg = completionEvents.length
      ? Math.round(totalScore / completionEvents.length)
      : 0;
    const xp = filtered.reduce((acc, e) => acc + (e.xp || 0), 0);
    return {
      activities: filtered.length,
      completions: completionEvents.length,
      averageScore: avg,
      xp,
    };
  };

  const badgeBag = await ensureBadgesForUser(User, Post, userId);

  const userDocMut = await User.findById(userId);
  const hearts = serializeHearts(userDocMut);

  res.json({
    user: {
      xp: userFresh.xp || 0,
      streak: userFresh.streak || 0,
      longestStreak: userFresh.longestStreak || 0,
      cefrLevel: cefr,
      hearts,
      subscriptionTier: userFresh.subscriptionTier || "free",
      bio: userFresh.bio || "",
      featuredBadgeId: userFresh.featuredBadgeId || "",
      shopXpBoostUntil:
        userFresh.shopXpBoostUntil &&
        new Date(userFresh.shopXpBoostUntil).getTime() > Date.now()
          ? userFresh.shopXpBoostUntil
          : null,
    },
    badges: badgeBag.all,
    badgesEarned: badgeBag.earned,
    learningPath,
    roadmap,
    units: {
      total: totalUnits,
      completed: completedUnits,
      incomplete,
      summaries,
    },
    daily: stats(startDay),
    weekly: stats(startWeek),
    monthly: stats(startMonth),
  });
});

module.exports = router;
