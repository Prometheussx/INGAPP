import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import IconButton from "@mui/material/IconButton";
import Divider from "@mui/material/Divider";
import CampaignIcon from "@mui/icons-material/Campaign";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import FlagIcon from "@mui/icons-material/Flag";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { apiFetch, createEventsConnection, getUser } from "../../lib/api";

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return `${diff}s önce`;
  if (diff < 3600) return `${Math.floor(diff / 60)}d önce`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}sa önce`;
  return `${Math.floor(diff / 86400)}g önce`;
}

function authorName(a) {
  if (!a) return "Kullanıcı";
  return a.displayName || (a.email ? a.email.split("@")[0] : "Kullanıcı");
}

export default function StudentCommunity() {
  const [posts, setPosts] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const me = getUser();

  async function load() {
    const [p, a] = await Promise.all([
      apiFetch("/api/posts?scope=community"),
      apiFetch("/api/announcements").catch(() => []),
    ]);
    setPosts(p);
    setAnnouncements(a);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (
        msg.type === "post_updated" ||
        msg.type === "comment_updated" ||
        msg.type === "announcement_updated"
      ) {
        load();
      }
    });
    return () => es.close();
  }, []);

  async function submitPost() {
    if (!body.trim()) return;
    setPosting(true);
    setError("");
    try {
      await apiFetch("/api/posts", {
        method: "POST",
        body: JSON.stringify({ scope: "community", title, body }),
      });
      setBody("");
      setTitle("");
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setPosting(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Typography variant="h5" fontWeight={800}>
          Topluluk
        </Typography>
      </Stack>

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" } }}>
        <Stack spacing={3}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography fontWeight={700} sx={{ mb: 2 }}>Yeni gönderi</Typography>
            <Stack spacing={1.5}>
              <TextField
                label="Başlık (opsiyonel)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                size="small"
              />
              <TextField
                placeholder="Topluluğa bir şeyler yaz..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                multiline
                minRows={3}
              />
              {error && <Typography color="error" sx={{ fontSize: 13 }}>{error}</Typography>}
              <Stack direction="row" justifyContent="flex-end">
                <Button
                  variant="contained"
                  onClick={submitPost}
                  disabled={posting || !body.trim()}
                >
                  Paylaş
                </Button>
              </Stack>
            </Stack>
          </Paper>

          <Stack spacing={2}>
            {posts.map((p) => (
              <PostCard key={p._id} post={p} me={me} onChange={load} />
            ))}
            {posts.length === 0 && (
              <Paper sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
                <Typography color="text.secondary">Henüz gönderi yok. İlk paylaşımı sen yap!</Typography>
              </Paper>
            )}
          </Stack>
        </Stack>

        <Stack spacing={3}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
              <CampaignIcon color="primary" />
              <Typography fontWeight={800}>Duyurular</Typography>
            </Stack>
            <Stack spacing={1.5} divider={<Divider />}>
              {announcements.length === 0 && (
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                  Henüz duyuru yok.
                </Typography>
              )}
              {announcements.map((a) => (
                <Box key={a._id}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {a.pinned && <Chip size="small" color="warning" label="Sabitli" />}
                    <Typography fontWeight={700}>{a.title}</Typography>
                  </Stack>
                  <Typography sx={{ fontSize: 13, mt: 0.5, color: "text.secondary", whiteSpace: "pre-wrap" }}>
                    {a.body}
                  </Typography>
                  <Typography sx={{ fontSize: 11, mt: 0.5, color: "text.disabled" }}>
                    {timeAgo(a.createdAt)} • {authorName(a.createdBy)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Paper>
        </Stack>
      </Box>
    </Stack>
  );
}

export function PostCard({ post, me, onChange, allowDelete = false }) {
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentBody, setCommentBody] = useState("");
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount || 0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [commentReportId, setCommentReportId] = useState(null);
  const [commentReportText, setCommentReportText] = useState("");

  const author = post.authorId;
  const isMine = me && author && String(author._id) === String(me.id);
  const canDelete = isMine || allowDelete || me?.role === "admin";

  async function loadComments() {
    const items = await apiFetch(`/api/posts/${post._id}/comments`);
    setComments(items);
  }

  async function toggleComments() {
    const next = !showComments;
    setShowComments(next);
    if (next) await loadComments();
  }

  async function toggleLike() {
    try {
      const r = await apiFetch(`/api/posts/${post._id}/like`, { method: "POST" });
      setLiked(r.likedByMe);
      setLikeCount(r.likeCount);
    } catch {
      // ignore
    }
  }

  async function addComment() {
    if (!commentBody.trim()) return;
    await apiFetch(`/api/posts/${post._id}/comments`, {
      method: "POST",
      body: JSON.stringify({ body: commentBody }),
    });
    setCommentBody("");
    await loadComments();
    onChange?.();
  }

  async function deleteComment(id) {
    await apiFetch(`/api/posts/comments/${id}`, { method: "DELETE" });
    await loadComments();
    onChange?.();
  }

  async function deletePost() {
    if (!confirm("Bu gönderi silinsin mi?")) return;
    await apiFetch(`/api/posts/${post._id}`, { method: "DELETE" });
    onChange?.();
  }

  async function sendReport() {
    if (!reportText.trim()) return;
    await apiFetch(`/api/reports`, {
      method: "POST",
      body: JSON.stringify({ targetType: "post", targetId: post._id, reason: reportText }),
    });
    setReportText("");
    setReportOpen(false);
  }

  async function sendCommentReport(cid) {
    if (!commentReportText.trim()) return;
    await apiFetch(`/api/reports`, {
      method: "POST",
      body: JSON.stringify({ targetType: "comment", targetId: cid, reason: commentReportText }),
    });
    setCommentReportId(null);
    setCommentReportText("");
  }

  const initial = (authorName(author)[0] || "?").toUpperCase();

  return (
    <Paper sx={{ p: 3, borderRadius: 3 }}>
      <Stack direction="row" spacing={2} alignItems="flex-start">
        <Avatar sx={{ bgcolor: "primary.main" }}>{initial}</Avatar>
        <Box sx={{ flex: 1 }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography fontWeight={700}>{authorName(author)}</Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{timeAgo(post.createdAt)}</Typography>
          </Stack>
          {post.title && (
            <Typography fontWeight={700} sx={{ mt: 0.5 }}>{post.title}</Typography>
          )}
          <Typography sx={{ mt: 1, whiteSpace: "pre-wrap" }}>{post.body}</Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} alignItems="center">
            <IconButton size="small" onClick={toggleLike} color={liked ? "error" : "default"}>
              {liked ? <FavoriteIcon fontSize="small" /> : <FavoriteBorderIcon fontSize="small" />}
            </IconButton>
            <Typography sx={{ fontSize: 13 }}>{likeCount}</Typography>
            <IconButton size="small" onClick={toggleComments}>
              <ChatBubbleOutlineIcon fontSize="small" />
            </IconButton>
            <Typography sx={{ fontSize: 13 }}>{post.commentCount || 0}</Typography>
            <Box sx={{ flex: 1 }} />
            {!isMine && (
              <IconButton size="small" onClick={() => { setCommentReportId(null); setReportOpen((v) => !v); }} title="Şikayet et">
                <FlagIcon fontSize="small" />
              </IconButton>
            )}
            {canDelete && (
              <IconButton size="small" color="error" onClick={deletePost} title="Sil">
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            )}
          </Stack>

          {reportOpen && (
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Şikayet sebebi..."
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
              />
              <Button size="small" variant="contained" onClick={sendReport}>Gönder</Button>
            </Stack>
          )}

          {showComments && (
            <Box sx={{ mt: 2, pl: 1, borderLeft: "2px solid #f0f0f0" }}>
              <Stack spacing={1}>
                {comments.map((c) => {
                  const cAuthor = c.authorId;
                  const myComment = me && cAuthor && String(cAuthor._id) === String(me.id);
                  return (
                    <Box key={c._id} sx={{ pl: 1, py: 0.5 }}>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{authorName(cAuthor)}</Typography>
                        <Typography sx={{ fontSize: 11, color: "text.secondary" }}>{timeAgo(c.createdAt)}</Typography>
                        <Box sx={{ flex: 1 }} />
                        {!myComment && (
                          <IconButton
                            size="small"
                            title="Şikayet et"
                            onClick={() => {
                              setCommentReportId((id) => (id === c._id ? null : c._id));
                              setCommentReportText("");
                              setReportOpen(false);
                            }}
                          >
                            <FlagIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        )}
                        {(myComment || me?.role === "admin") && (
                          <IconButton size="small" color="error" onClick={() => deleteComment(c._id)}>
                            <DeleteOutlineIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        )}
                      </Stack>
                      <Typography sx={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{c.body}</Typography>
                      {commentReportId === c._id && (
                        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                          <TextField
                            size="small"
                            fullWidth
                            placeholder="Şikayet sebebi..."
                            value={commentReportText}
                            onChange={(e) => setCommentReportText(e.target.value)}
                          />
                          <Button size="small" variant="contained" onClick={() => sendCommentReport(c._id)}>
                            Gönder
                          </Button>
                        </Stack>
                      )}
                    </Box>
                  );
                })}
                <Stack direction="row" spacing={1}>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="Yorum yaz..."
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        addComment();
                      }
                    }}
                  />
                  <Button variant="contained" onClick={addComment} disabled={!commentBody.trim()}>
                    Yorum
                  </Button>
                </Stack>
              </Stack>
            </Box>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}
