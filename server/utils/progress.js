const ProgressEvent = require("../models/ProgressEvent");
const User = require("../models/User");

function dateKey(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function diffDays(aKey, bKey) {
  if (!aKey || !bKey) return null;
  const a = new Date(`${aKey}T00:00:00`);
  const b = new Date(`${bKey}T00:00:00`);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

async function recordEventAndUpdateUser(userId, payload) {
  const xp = Math.max(0, Number(payload.xp) || 0);

  const userFresh = await User.findById(userId);
  if (!userFresh) return null;
  let mult =
    userFresh.shopXpBoostUntil &&
    new Date(userFresh.shopXpBoostUntil).getTime() > Date.now()
      ? 2
      : 1;
  const xpApplied = xp * mult;

  await ProgressEvent.create({ userId, ...payload, xp: xpApplied });

  const today = dateKey();
  const last = userFresh.lastActiveDate || "";
  let streak = userFresh.streak || 0;
  if (last === today) {
    // already active today, no change to streak
  } else {
    const delta = diffDays(last, today);
    if (delta === 1) streak += 1;
    else streak = 1;
    userFresh.lastActiveDate = today;
  }
  userFresh.streak = streak;
  userFresh.longestStreak = Math.max(userFresh.longestStreak || 0, streak);
  userFresh.xp = (userFresh.xp || 0) + xpApplied;
  await userFresh.save();
  return userFresh;
}

function startOfWeek(d = new Date()) {
  const date = new Date(d);
  const day = (date.getDay() + 6) % 7; // monday-based
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - day);
  return date;
}

function startOfMonth(d = new Date()) {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  date.setDate(1);
  return date;
}

function startOfDay(d = new Date()) {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  return date;
}

module.exports = {
  dateKey,
  diffDays,
  recordEventAndUpdateUser,
  startOfWeek,
  startOfMonth,
  startOfDay,
};
