const express = require("express");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Club = require("../models/Club");
const ClubMember = require("../models/ClubMember");
const ProgressEvent = require("../models/ProgressEvent");
const { auth, optionalAuth } = require("../middleware/auth");
const { recordEventAndUpdateUser } = require("../utils/progress");

const router = express.Router();

router.get("/", optionalAuth, async (req, res) => {
  const scope = req.query.scope === "club" ? "club" : "community";
  const filter = { scope, isHidden: false };
  if (scope === "club") {
    if (!req.query.clubId) return res.status(400).json({ message: "clubId gerekli." });
    filter.clubId = req.query.clubId;
  }
  const posts = await Post.find(filter)
    .populate("authorId", "email displayName xp")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  const myId = req.user ? String(req.user._id) : null;
  res.json(
    posts.map((p) => ({
      ...p,
      likeCount: p.likes?.length || 0,
      likedByMe: myId ? p.likes?.some((l) => String(l) === myId) : false,
    }))
  );
});

router.post("/", auth, async (req, res) => {
  if (req.user.banned) return res.status(403).json({ message: "Hesabın askıya alınmış." });
  const { scope = "community", clubId = null, title = "", body } = req.body;
  if (!body || !String(body).trim())
    return res.status(400).json({ message: "İçerik boş olamaz." });
  if (scope === "club") {
    if (!clubId) return res.status(400).json({ message: "clubId gerekli." });
    const isMember = await ClubMember.findOne({ clubId, userId: req.user._id });
    if (!isMember) return res.status(403).json({ message: "Bu kulübün üyesi değilsin." });
  }
  const created = await Post.create({
    authorId: req.user._id,
    scope,
    clubId: scope === "club" ? clubId : null,
    title: String(title || "").slice(0, 200),
    body: String(body).slice(0, 5000),
  });
  await recordEventAndUpdateUser(req.user._id, {
    type: "post_create",
    xp: 5,
  });
  req.app.locals.broadcastEvent("post_updated", {
    postId: created._id,
    scope,
    clubId,
    action: "created",
  });
  const populated = await Post.findById(created._id)
    .populate("authorId", "email displayName xp")
    .lean();
  res.status(201).json({
    ...populated,
    likeCount: 0,
    likedByMe: false,
  });
});

router.delete("/:id", auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Gönderi bulunamadı." });
  const isAuthor = String(post.authorId) === String(req.user._id);
  const isAdmin = req.user.role === "admin";
  let isClubOwner = false;
  if (post.clubId) {
    const club = await Club.findById(post.clubId).lean();
    if (club && String(club.ownerId) === String(req.user._id)) isClubOwner = true;
  }
  if (!isAuthor && !isAdmin && !isClubOwner)
    return res.status(403).json({ message: "Yetkin yok." });
  await Promise.all([
    Comment.deleteMany({ postId: post._id }),
    post.deleteOne(),
  ]);
  req.app.locals.broadcastEvent("post_updated", {
    postId: req.params.id,
    scope: post.scope,
    clubId: post.clubId,
    action: "deleted",
  });
  res.json({ ok: true });
});

router.post("/:id/like", auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Gönderi bulunamadı." });
  const me = String(req.user._id);
  const idx = post.likes.findIndex((l) => String(l) === me);
  if (idx >= 0) post.likes.splice(idx, 1);
  else post.likes.push(req.user._id);
  await post.save();
  req.app.locals.broadcastEvent("post_updated", { postId: post._id, action: "liked" });
  res.json({ likeCount: post.likes.length, likedByMe: idx < 0 });
});

router.get("/:id/comments", optionalAuth, async (req, res) => {
  const items = await Comment.find({ postId: req.params.id, isHidden: false })
    .populate("authorId", "email displayName")
    .sort({ createdAt: 1 });
  res.json(items);
});

router.post("/:id/comments", auth, async (req, res) => {
  if (req.user.banned) return res.status(403).json({ message: "Hesabın askıya alınmış." });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: "Gönderi bulunamadı." });
  const body = String(req.body?.body || "").trim();
  if (!body) return res.status(400).json({ message: "Yorum boş olamaz." });
  const comment = await Comment.create({
    postId: post._id,
    authorId: req.user._id,
    body: body.slice(0, 2000),
  });
  post.commentCount = await Comment.countDocuments({ postId: post._id, isHidden: false });
  await post.save();
  await recordEventAndUpdateUser(req.user._id, {
    type: "comment_create",
    xp: 2,
  });
  req.app.locals.broadcastEvent("comment_updated", {
    postId: post._id,
    commentId: comment._id,
    action: "created",
  });
  const populated = await Comment.findById(comment._id).populate(
    "authorId",
    "email displayName"
  );
  res.status(201).json(populated);
});

router.delete("/comments/:id", auth, async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) return res.status(404).json({ message: "Yorum bulunamadı." });
  const isAuthor = String(comment.authorId) === String(req.user._id);
  const isAdmin = req.user.role === "admin";
  if (!isAuthor && !isAdmin)
    return res.status(403).json({ message: "Yetkin yok." });
  await comment.deleteOne();
  await Post.findByIdAndUpdate(comment.postId, {
    commentCount: await Comment.countDocuments({ postId: comment.postId, isHidden: false }),
  });
  req.app.locals.broadcastEvent("comment_updated", {
    postId: comment.postId,
    commentId: comment._id,
    action: "deleted",
  });
  res.json({ ok: true });
});

module.exports = router;
