const express = require("express");
const Report = require("../models/Report");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const User = require("../models/User");
const Club = require("../models/Club");
const ClubMember = require("../models/ClubMember");
const { auth } = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");

const router = express.Router();

function clubContextFromPost(post) {
  if (!post || post.scope !== "club" || !post.clubId) return null;
  const c = post.clubId;
  if (typeof c !== "object" || !c._id) return null;
  return {
    _id: c._id,
    name: c.name,
    slug: c.slug,
    ownerId: c.ownerId,
  };
}

async function postWithClub(postId) {
  return Post.findById(postId)
    .populate("clubId", "name slug ownerId")
    .lean();
}

/** Yorum / gönderi raporundan kulüpten çıkarma için bağlam üretir. */
async function kickClubContextForReport(report) {
  let postDoc = null;
  let authorId = null;
  if (report.targetType === "post") {
    postDoc = await postWithClub(report.targetId);
    authorId = postDoc?.authorId;
  } else if (report.targetType === "comment") {
    const commentDoc = await Comment.findById(report.targetId).lean();
    if (!commentDoc) return { error: "Yorum bulunamadı." };
    authorId = commentDoc.authorId;
    postDoc = await postWithClub(commentDoc.postId);
  } else return { error: "Bu işlem yalnızca gönderi veya yorum şikayetleri için kullanılabilir." };
  if (!postDoc || postDoc.scope !== "club" || !postDoc.clubId || !clubContextFromPost(postDoc)) {
    return { error: "Bu şikayet bir kulüp gönderisi veya yorumuyla ilişkili değil." };
  }
  const ctx = clubContextFromPost(postDoc);
  const userId = authorId ? String(authorId) : null;
  if (!userId) return { error: "Yazar bulunamadı." };
  const ownerStr = ctx.ownerId ? String(ctx.ownerId) : "";
  if (userId === ownerStr) return { error: "Kulüp sahibi kulüpten çıkarılamaz." };
  const exists = await Club.exists({ _id: ctx._id });
  if (!exists) return { error: "Kulüp bulunamadı." };
  return { ctx, userId };
}

router.post("/", auth, async (req, res) => {
  const { targetType, targetId, reason } = req.body;
  if (!["post", "comment", "user"].includes(targetType))
    return res.status(400).json({ message: "Geçersiz hedef türü." });
  if (!targetId || !reason || !String(reason).trim())
    return res.status(400).json({ message: "Hedef ve gerekçe zorunludur." });
  const created = await Report.create({
    targetType,
    targetId,
    reason: String(reason).slice(0, 1000),
    reportedBy: req.user._id,
  });
  req.app.locals.broadcastEvent("report_updated", { id: created._id, action: "created" });
  res.status(201).json(created);
});

router.get("/", auth, adminOnly, async (req, res) => {
  const status = req.query.status || "open";
  const filter = status === "all" ? {} : { status };
  const reports = await Report.find(filter)
    .populate("reportedBy", "email displayName")
    .sort({ status: 1, createdAt: -1 })
    .lean();

  const enriched = await Promise.all(
    reports.map(async (r) => {
      let target = null;
      let clubContext = null;
      if (r.targetType === "post") {
        target = await Post.findById(r.targetId)
          .populate("authorId", "email displayName")
          .populate("clubId", "name slug ownerId")
          .lean();
        clubContext = clubContextFromPost(target);
      } else if (r.targetType === "comment") {
        target = await Comment.findById(r.targetId).populate("authorId", "email displayName").lean();
        if (target) {
          const postDoc = await postWithClub(target.postId);
          clubContext = clubContextFromPost(postDoc);
          target.postClubContext = clubContext;
        }
      } else if (r.targetType === "user") {
        target = await User.findById(r.targetId).select("email displayName banned").lean();
      }
      return { ...r, target, clubContext };
    })
  );

  res.json(enriched);
});

router.post("/:id/resolve", auth, adminOnly, async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ message: "Rapor bulunamadı." });
  const action = req.body?.action;

  if (action === "kick_from_club") {
    const k = await kickClubContextForReport(report);
    if (k.error) return res.status(400).json({ message: k.error });
    await ClubMember.findOneAndDelete({ clubId: k.ctx._id, userId: k.userId });
    const mc = await ClubMember.countDocuments({ clubId: k.ctx._id });
    await Club.findByIdAndUpdate(k.ctx._id, { memberCount: mc });
    req.app.locals.broadcastEvent("club_updated", { clubId: k.ctx._id });
  } else if (action === "ban_author") {
    if (!["post", "comment"].includes(report.targetType)) {
      return res
        .status(400)
        .json({ message: "Bu işlem yalnızca gönderi veya yorum şikayetleri için kullanılabilir." });
    }
    const authorUserId =
      report.targetType === "post"
        ? (await Post.findById(report.targetId).select("authorId").lean())?.authorId
        : (await Comment.findById(report.targetId).select("authorId").lean())?.authorId;
    if (!authorUserId) return res.status(400).json({ message: "Yazar bulunamadı." });
    await User.findByIdAndUpdate(authorUserId, {
      banned: true,
      banReason: req.body?.reason || report.reason,
      bannedAt: new Date(),
    });
    req.app.locals.broadcastEvent("user_updated", { userId: authorUserId, action: "banned" });
  } else if (action === "delete_post" && report.targetType === "post") {
    await Comment.deleteMany({ postId: report.targetId });
    await Post.findByIdAndDelete(report.targetId);
    req.app.locals.broadcastEvent("post_updated", { postId: report.targetId, action: "deleted" });
  } else if (action === "delete_comment" && report.targetType === "comment") {
    const c = await Comment.findById(report.targetId);
    if (c) {
      await c.deleteOne();
      await Post.findByIdAndUpdate(c.postId, {
        commentCount: await Comment.countDocuments({ postId: c.postId, isHidden: false }),
      });
      req.app.locals.broadcastEvent("comment_updated", {
        postId: c.postId,
        commentId: c._id,
        action: "deleted",
      });
    }
  } else if (action === "ban_user" && report.targetType === "user") {
    await User.findByIdAndUpdate(report.targetId, {
      banned: true,
      banReason: req.body?.reason || report.reason,
      bannedAt: new Date(),
    });
    req.app.locals.broadcastEvent("user_updated", { userId: report.targetId, action: "banned" });
  }

  report.status = action === "dismiss" ? "dismissed" : "resolved";
  report.resolvedBy = req.user._id;
  report.resolvedAt = new Date();
  await report.save();

  req.app.locals.broadcastEvent("report_updated", { id: report._id, action: "resolved" });
  res.json({ ok: true });
});

module.exports = router;
