const Content = require("../models/Content");
const UserProgress = require("../models/UserProgress");
const Unit = require("../models/Unit");

const DEFAULT_LEVEL = "B1";
const LEVEL_CHAIN = Unit.CEFR_LEVELS || ["A1", "A2", "B1", "B2", "C1", "C2"];
const LEVEL_RANK = Object.fromEntries(LEVEL_CHAIN.map((l, i) => [l, i]));

function resolveLevel(unit) {
  const lv = unit?.level && String(unit.level).trim() ? String(unit.level).trim() : DEFAULT_LEVEL;
  return LEVEL_CHAIN.includes(lv) ? lv : DEFAULT_LEVEL;
}

function chainRank(cefrLevel) {
  const l = LEVEL_CHAIN.includes(cefrLevel) ? cefrLevel : DEFAULT_LEVEL;
  return LEVEL_RANK[l];
}

async function countsForUnits(unitIds, userId) {
  const counts = {};
  const completed = {};
  for (const uid of unitIds) {
    const id = String(uid);
    counts[id] = await Content.countDocuments({ unitId: uid });
    completed[id] = await UserProgress.countDocuments({ userId, unitId: uid });
  }
  return { counts, completed };
}

function sortPublishedUnits(all) {
  return [...all].sort((a, b) => {
    const lr = LEVEL_RANK[resolveLevel(a)] - LEVEL_RANK[resolveLevel(b)];
    if (lr !== 0) return lr;
    return (a.order || 0) - (b.order || 0);
  });
}

async function flattenedChainUpTo(cefrLevel) {
  const maxRank = chainRank(cefrLevel);
  const all = sortPublishedUnits(await Unit.find({ published: true }).lean());
  return all.filter((u) => LEVEL_RANK[resolveLevel(u)] <= maxRank);
}

async function buildLearningPathSummaries(userId, cefrLevel) {
  const chain = await flattenedChainUpTo(cefrLevel);
  const ids = chain.map((u) => u._id);
  const { counts, completed } = await countsForUnits(ids, userId);

  let prevFullyDone = true;
  const units = [];

  for (const u of chain) {
    const id = String(u._id);
    const total = counts[id] || 0;
    const doneCnt = completed[id] || 0;
    const done = total === 0 || doneCnt >= total;
    const percent = total === 0 ? 100 : Math.round((Math.min(doneCnt, total) / total) * 100);

    let locked = false;
    let lockReason = "";

    if (!prevFullyDone) {
      locked = true;
      lockReason = "Önceki üniteyi tamamlaman gerek.";
    }

    prevFullyDone = prevFullyDone && done;

    units.push({
      _id: u._id,
      title: u.title,
      description: u.description,
      order: u.order,
      level: resolveLevel(u),
      total,
      completed: Math.min(doneCnt, total),
      percent,
      done,
      locked,
      lockReason,
    });
  }

  const active = units.find((x) => !x.done && !x.locked);

  let todayGoals = [];

  if (active && active.total > 0) {
    const contents = await Content.find({ unitId: active._id })
      .sort({ order: 1, createdAt: 1 })
      .select("_id title type order")
      .lean();
    const doneSet = new Set(
      (
        await UserProgress.find({
          userId,
          unitId: active._id,
        })
          .select("contentId")
          .lean()
      ).map((p) => String(p.contentId))
    );
    todayGoals = contents.filter((c) => !doneSet.has(String(c._id)));
  }

  return {
    cefrLevel: cefrLevel && LEVEL_CHAIN.includes(cefrLevel) ? cefrLevel : DEFAULT_LEVEL,
    units,
    activeUnitId: active ? active._id : null,
    activeUnitTitle: active ? active.title : "",
    todayGoals,
    dailyTargetCount: todayGoals.length,
  };
}

async function buildRoadmap(userId, cefrLevel) {
  const sortedAll = sortPublishedUnits(await Unit.find({ published: true }).lean());
  const safeLevel = LEVEL_CHAIN.includes(cefrLevel) ? cefrLevel : DEFAULT_LEVEL;
  const userRank = chainRank(safeLevel);

  const accessibleChain = sortedAll.filter((u) => LEVEL_RANK[resolveLevel(u)] <= userRank);
  const { counts: accCounts, completed: accCompleted } = await countsForUnits(
    accessibleChain.map((u) => u._id),
    userId
  );

  let prevFullyDone = true;
  const accessibleSummariesMap = {};

  for (const u of accessibleChain) {
    const id = String(u._id);
    const total = accCounts[id] || 0;
    const doneCnt = accCompleted[id] || 0;
    const done = total === 0 || doneCnt >= total;
    const percent = total === 0 ? 100 : Math.round((Math.min(doneCnt, total) / total) * 100);

    let locked = false;
    let lockReason = "";
    if (!prevFullyDone) {
      locked = true;
      lockReason = "Önceki üniteyi tamamlaman gerek.";
    }
    prevFullyDone = prevFullyDone && done;

    accessibleSummariesMap[id] = {
      _id: u._id,
      title: u.title,
      description: u.description || "",
      order: u.order,
      level: resolveLevel(u),
      total,
      completed: Math.min(doneCnt, total),
      percent,
      done,
      locked,
      lockReason,
      previewLocked: false,
    };
  }

  const previewUnits = sortedAll.filter((u) => LEVEL_RANK[resolveLevel(u)] > userRank);
  const previewIds = [...new Set(previewUnits.map((u) => String(u._id)))];
  const previewTotals = {};
  await Promise.all(
    previewIds.map(async (pid) => {
      const oid = previewUnits.find((u) => String(u._id) === pid)?._id;
      if (!oid) return;
      previewTotals[pid] = await Content.countDocuments({ unitId: oid });
    })
  );

  const areas = LEVEL_CHAIN.map((level) => {
    const levelUnits = sortedAll.filter((u) => resolveLevel(u) === level);
    const previewZone = LEVEL_RANK[level] > userRank;

    const units = levelUnits.map((u) => {
      if (previewZone) {
        const id = String(u._id);
        const totalGhost = previewTotals[id] ?? 0;
        return {
          _id: u._id,
          title: u.title,
          description: u.description || "",
          order: u.order,
          level: resolveLevel(u),
          total: totalGhost,
          completed: 0,
          percent: 0,
          done: false,
          locked: true,
          lockReason:
            "Bu dil bölümü profilindeki seviye yolundan sonra açılacak (şimdilik önizleme).",
          previewLocked: true,
        };
      }
      const sm = accessibleSummariesMap[String(u._id)];
      if (!sm)
        return {
          _id: u._id,
          title: u.title,
          description: u.description || "",
          order: u.order,
          level: resolveLevel(u),
          total: 0,
          completed: 0,
          percent: 0,
          done: false,
          locked: true,
          lockReason: "Henüz yüklenmedi.",
          previewLocked: false,
        };
      return sm;
    });

    return {
      level,
      lockedRegion: previewZone && levelUnits.length > 0,
      units,
    };
  });

  return { cefrLevel: safeLevel, areas };
}

async function assertStudentUnitAccess(userId, userRole, unitId, cefrLevel) {
  if (userRole === "admin") return { ok: true };

  const unit = await Unit.findById(unitId).lean();
  if (!unit) return { ok: false, status: 404, message: "Ünite bulunamadı." };
  if (!unit.published) return { ok: false, status: 403, message: "Bu üniteye erişim yok." };

  const level = resolveLevel(unit);
  if (LEVEL_RANK[level] > chainRank(cefrLevel)) {
    return {
      ok: false,
      status: 403,
      message: "Bu üniteyi açmak için profilinden daha üst bir dil seviyesi seçmelisin.",
    };
  }

  const path = await buildLearningPathSummaries(userId, cefrLevel);
  const u = path.units.find((x) => String(x._id) === String(unitId));
  if (!u || u.locked) {
    return { ok: false, status: 403, message: u?.lockReason || "Bu ünite kilitli." };
  }

  return { ok: true };
}

module.exports = {
  DEFAULT_LEVEL,
  LEVEL_CHAIN,
  resolveLevel,
  flattenedChainUpTo,
  buildLearningPathSummaries,
  buildRoadmap,
  assertStudentUnitAccess,
};
