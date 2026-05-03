import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import { apiFetch, createEventsConnection } from "../../lib/api";

export default function AdminCommunity() {
  const [tab, setTab] = useState("posts");
  const [posts, setPosts] = useState([]);
  const [reports, setReports] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [annForm, setAnnForm] = useState({ title: "", body: "", pinned: false });

  async function load() {
    const [p, r, a] = await Promise.all([
      apiFetch("/api/posts?scope=community"),
      apiFetch("/api/reports?status=open"),
      apiFetch("/api/announcements"),
    ]);
    setPosts(p);
    setReports(r);
    setAnnouncements(a);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (
        msg.type === "post_updated" ||
        msg.type === "comment_updated" ||
        msg.type === "report_updated" ||
        msg.type === "announcement_updated" ||
        msg.type === "club_updated"
      ) {
        load();
      }
    });
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function deletePost(id) {
    if (!confirm("Gönderi silinsin mi?")) return;
    await apiFetch(`/api/posts/${id}`, { method: "DELETE" });
    load();
  }

  async function resolveReport(id, action) {
    const needConfirm =
      action === "ban_author" ||
      action === "kick_from_club" ||
      action === "ban_user";
    let msg = "";
    if (action === "ban_author") msg = "Yazarı site genelinden yasaklamak istediğinize emin misiniz?";
    if (action === "kick_from_club") msg = "Bu kişiyi yalnızca bu kulüpten çıkarmak istediğinize emin misiniz?";
    if (action === "ban_user") msg = "Kullanıcıyı yasaklamak istediğinize emin misiniz?";
    if (needConfirm && !confirm(msg)) return;
    await apiFetch(`/api/reports/${id}/resolve`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    load();
  }

  async function createAnn() {
    if (!annForm.title || !annForm.body) return;
    await apiFetch("/api/announcements", {
      method: "POST",
      body: JSON.stringify(annForm),
    });
    setAnnForm({ title: "", body: "", pinned: false });
    load();
  }

  async function deleteAnn(id) {
    if (!confirm("Duyuru silinsin mi?")) return;
    await apiFetch(`/api/announcements/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" fontWeight={800}>Topluluk Yönetimi</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)}>
        <Tab value="posts" label={`Gönderiler (${posts.length})`} />
        <Tab value="reports" label={`Şikayetler (${reports.length})`} />
        <Tab value="announcements" label={`Duyurular (${announcements.length})`} />
      </Tabs>

      {tab === "posts" && (
        <Stack spacing={2}>
          {posts.map((p) => (
            <Paper key={p._id} sx={{ p: 2.5, borderRadius: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box sx={{ flex: 1 }}>
                  <Typography fontWeight={700}>
                    {p.authorId?.displayName || p.authorId?.email}
                  </Typography>
                  {p.title && <Typography fontWeight={700}>{p.title}</Typography>}
                  <Typography sx={{ whiteSpace: "pre-wrap", mt: 0.5 }}>{p.body}</Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                    <Chip size="small" label={`${p.likeCount} beğeni`} />
                    <Chip size="small" label={`${p.commentCount} yorum`} />
                  </Stack>
                </Box>
                <Button color="error" onClick={() => deletePost(p._id)}>Sil</Button>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {tab === "reports" && (
        <Stack spacing={2}>
          {reports.length === 0 && (
            <Paper sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
              <Typography color="text.secondary">Açık şikayet yok.</Typography>
            </Paper>
          )}
          {reports.map((r) => (
            <Paper key={r._id} sx={{ p: 2.5, borderRadius: 3 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1, flexWrap: "wrap", gap: 0.75 }}>
                <Chip size="small" color="error" label={r.targetType} />
                {r.clubContext ? (
                  <Chip
                    size="small"
                    color="info"
                    clickable
                    component={RouterLink}
                    to={`/dashboard/clubs/${r.clubContext._id}`}
                    label={`Kulüp: ${r.clubContext.name}`}
                  />
                ) : ["post", "comment"].includes(r.targetType) ? (
                  <Chip size="small" variant="outlined" label="Genel topluluk" />
                ) : null}
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                  Şikâyet eden: {r.reportedBy?.displayName || r.reportedBy?.email}
                </Typography>
              </Stack>
              <Typography sx={{ fontStyle: "italic", color: "text.secondary" }}>
                "{r.reason}"
              </Typography>
              {r.target && (
                <Box sx={{ mt: 1.5, p: 1.5, bgcolor: "#f6f7fb", borderRadius: 2 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                    {r.target.authorId?.displayName ||
                      r.target.authorId?.email ||
                      r.target.email ||
                      "Hedef"}
                  </Typography>
                  <Typography sx={{ fontSize: 13, whiteSpace: "pre-wrap", mt: 0.5 }}>
                    {r.target.body || r.target.title || ""}
                  </Typography>
                </Box>
              )}
              <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                {r.targetType === "post" && (
                  <Button color="error" variant="outlined" onClick={() => resolveReport(r._id, "delete_post")}>
                    Gönderiyi Sil
                  </Button>
                )}
                {r.targetType === "comment" && (
                  <Button color="error" variant="outlined" onClick={() => resolveReport(r._id, "delete_comment")}>
                    Yorumu Sil
                  </Button>
                )}
                {(r.targetType === "post" || r.targetType === "comment") && (
                  <Button variant="outlined" color="warning" onClick={() => resolveReport(r._id, "ban_author")}>
                    Yazarı yasakla (site geneli)
                  </Button>
                )}
                {r.clubContext &&
                  (r.targetType === "post" || r.targetType === "comment") && (
                    <Button variant="outlined" onClick={() => resolveReport(r._id, "kick_from_club")}>
                      Kulüpten çıkar
                    </Button>
                  )}
                {r.targetType === "user" && (
                  <Button color="error" variant="outlined" onClick={() => resolveReport(r._id, "ban_user")}>
                    Kullanıcıyı Banla
                  </Button>
                )}
                <Button onClick={() => resolveReport(r._id, "resolve")}>Çözüldü</Button>
                <Button onClick={() => resolveReport(r._id, "dismiss")}>Reddet</Button>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {tab === "announcements" && (
        <Stack spacing={2}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography fontWeight={800} sx={{ mb: 2 }}>Yeni Duyuru</Typography>
            <Stack spacing={1.5}>
              <TextField
                label="Başlık"
                value={annForm.title}
                onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
              />
              <TextField
                label="İçerik"
                multiline
                minRows={3}
                value={annForm.body}
                onChange={(e) => setAnnForm((f) => ({ ...f, body: e.target.value }))}
              />
              <Stack direction="row" spacing={1} alignItems="center">
                <Button
                  variant={annForm.pinned ? "contained" : "outlined"}
                  size="small"
                  onClick={() => setAnnForm((f) => ({ ...f, pinned: !f.pinned }))}
                >
                  {annForm.pinned ? "Sabitlenecek" : "Sabitle"}
                </Button>
                <Box sx={{ flex: 1 }} />
                <Button variant="contained" onClick={createAnn}>
                  Yayınla
                </Button>
              </Stack>
            </Stack>
          </Paper>

          <Stack spacing={1.5}>
            {announcements.map((a) => (
              <Paper key={a._id} sx={{ p: 2.5, borderRadius: 3 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Stack direction="row" spacing={1} alignItems="center">
                    {a.pinned && <Chip size="small" color="warning" label="Sabit" />}
                    <Typography fontWeight={800}>{a.title}</Typography>
                  </Stack>
                  <Button color="error" onClick={() => deleteAnn(a._id)}>Sil</Button>
                </Stack>
                <Typography sx={{ mt: 1, color: "text.secondary", whiteSpace: "pre-wrap" }}>
                  {a.body}
                </Typography>
              </Paper>
            ))}
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}
