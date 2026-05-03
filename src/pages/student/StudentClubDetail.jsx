import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import { apiFetch, createEventsConnection, getUser } from "../../lib/api";
import { PostCard } from "./StudentCommunity";

export default function StudentClubDetail() {
  const { clubId } = useParams();
  const navigate = useNavigate();
  const me = getUser();

  const [club, setClub] = useState(null);
  const [members, setMembers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [c, m, p] = await Promise.all([
        apiFetch(`/api/clubs/${clubId}`),
        apiFetch(`/api/clubs/${clubId}/members`),
        apiFetch(`/api/posts?scope=club&clubId=${clubId}`),
      ]);
      setClub(c);
      setMembers(m);
      setPosts(p);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (
        msg.type === "post_updated" ||
        msg.type === "comment_updated" ||
        msg.type === "club_updated"
      ) {
        load();
      }
    });
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId]);

  if (error) return <Typography color="error">{error}</Typography>;
  if (!club) return <Typography>Yükleniyor...</Typography>;

  const isOwner = club.myRole === "owner";
  const isMember = !!club.myRole;

  async function createPost() {
    if (!body.trim()) return;
    await apiFetch("/api/posts", {
      method: "POST",
      body: JSON.stringify({ scope: "club", clubId, title, body }),
    });
    setBody("");
    setTitle("");
    load();
  }

  async function joinClub() {
    await apiFetch(`/api/clubs/${clubId}/join`, { method: "POST" });
    load();
  }

  async function leaveClub() {
    await apiFetch(`/api/clubs/${clubId}/leave`, { method: "POST" });
    load();
  }

  async function kickMember(userId) {
    if (!confirm("Bu üye kulüpten çıkarılsın mı?")) return;
    await apiFetch(`/api/clubs/${clubId}/members/${userId}`, { method: "DELETE" });
    load();
  }

  async function deleteClub() {
    if (!confirm(`"${club.name}" kulübü silinecek. Onaylıyor musun?`)) return;
    await apiFetch(`/api/clubs/${clubId}`, { method: "DELETE" });
    navigate("/dashboard/clubs");
  }

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={3} alignItems={{ sm: "center" }}>
          <Avatar sx={{ width: 72, height: 72, bgcolor: "primary.main", fontSize: 28 }}>
            {(club.name || "?")[0].toUpperCase()}
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="h5" fontWeight={800}>{club.name}</Typography>
              {club.topic && <Chip size="small" label={club.topic} />}
              <Chip size="small" color="info" label={`${club.memberCount} üye`} />
              {isOwner && <Chip size="small" color="warning" label="Sahip" />}
            </Stack>
            <Typography sx={{ mt: 1, color: "text.secondary" }}>{club.description}</Typography>
            <Typography sx={{ mt: 0.5, fontSize: 12, color: "text.disabled" }}>
              Sahibi: {club.owner?.displayName || club.owner?.email}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            {!isMember && (
              <Button variant="contained" onClick={joinClub}>Katıl</Button>
            )}
            {isMember && !isOwner && (
              <Button variant="outlined" color="error" onClick={leaveClub}>Ayrıl</Button>
            )}
            {(isOwner || me?.role === "admin") && (
              <Button variant="outlined" color="error" onClick={deleteClub}>Kulübü Sil</Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" } }}>
        <Stack spacing={2}>
          {isMember ? (
            <Paper sx={{ p: 3, borderRadius: 3 }}>
              <Typography fontWeight={700} sx={{ mb: 2 }}>Yeni gönderi</Typography>
              <Stack spacing={1.5}>
                <TextField
                  size="small"
                  label="Başlık (opsiyonel)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <TextField
                  multiline
                  minRows={3}
                  placeholder="Kulübe bir şeyler paylaş..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
                <Stack direction="row" justifyContent="flex-end">
                  <Button variant="contained" onClick={createPost} disabled={!body.trim()}>
                    Paylaş
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          ) : (
            <Paper sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
              <Typography color="text.secondary">
                Gönderi yapabilmek için önce kulübe katılman gerek.
              </Typography>
            </Paper>
          )}

          <Stack spacing={2}>
            {posts.map((p) => (
              <PostCard key={p._id} post={p} me={me} onChange={load} allowDelete={isOwner} />
            ))}
            {posts.length === 0 && (
              <Paper sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
                <Typography color="text.secondary">Henüz gönderi yok.</Typography>
              </Paper>
            )}
          </Stack>
        </Stack>

        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography fontWeight={800} sx={{ mb: 2 }}>Üyeler ({members.length})</Typography>
          <Stack spacing={1} divider={<Divider />}>
            {members.map((m) => (
              <Stack key={m._id} direction="row" alignItems="center" spacing={1.5}>
                <Avatar sx={{ width: 32, height: 32, fontSize: 14 }}>
                  {((m.user?.displayName || m.user?.email || "?")[0] || "?").toUpperCase()}
                </Avatar>
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                    {m.user?.displayName || m.user?.email}
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {m.role === "owner" && <Chip size="small" color="warning" label="Sahip" sx={{ height: 16 }} />}
                    <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                      {m.user?.xp || 0} XP
                    </Typography>
                  </Stack>
                </Box>
                {(isOwner || me?.role === "admin") && m.role !== "owner" && (
                  <IconButton size="small" color="error" onClick={() => kickMember(m.user._id)} title="Üyeyi at">
                    <PersonRemoveIcon fontSize="small" />
                  </IconButton>
                )}
              </Stack>
            ))}
          </Stack>
        </Paper>
      </Box>
    </Stack>
  );
}
