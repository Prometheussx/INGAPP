import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import LinearProgress from "@mui/material/LinearProgress";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import Stars from "@mui/icons-material/Stars";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import VerifiedIcon from "@mui/icons-material/Verified";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GroupsIcon from "@mui/icons-material/Groups";
import CampaignIcon from "@mui/icons-material/Campaign";
import LockIcon from "@mui/icons-material/Lock";
import { apiFetch, createEventsConnection } from "../../lib/api";

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [infinityMsg, setInfinityMsg] = useState("");
  const [infinityErr, setInfinityErr] = useState("");
  const [leaderboard, setLeaderboard] = useState({ entries: [] });
  const [myClubs, setMyClubs] = useState([]);
  const [announcements, setAnnouncements] = useState([]);

  async function load() {
    const [s, lb, mc, ann] = await Promise.all([
      apiFetch("/api/progress/summary"),
      apiFetch("/api/leaderboard?period=weekly&limit=5"),
      apiFetch("/api/clubs/mine").catch(() => []),
      apiFetch("/api/announcements").catch(() => []),
    ]);
    setSummary(s);
    setLeaderboard(lb);
    setMyClubs(mc);
    setAnnouncements(ann);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (
        msg.type === "progress_updated" ||
        msg.type === "unit_completed" ||
        msg.type === "unit_updated" ||
        msg.type === "content_updated" ||
        msg.type === "club_updated" ||
        msg.type === "announcement_updated" ||
        msg.type === "user_updated"
      ) {
        load();
      }
    });
    return () => es.close();
  }, []);

  if (!summary) {
    return <Typography>Yükleniyor...</Typography>;
  }

  const { user, units, daily, weekly, monthly, learningPath } = summary;
  const lp = learningPath || { units: [], todayGoals: [], dailyTargetCount: 0, cefrLevel: user.cefrLevel };

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3, borderRadius: 3, border: "1px solid", borderColor: "primary.light" }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <CampaignIcon color="primary" />
          <Typography variant="h6" fontWeight={800}>Duyurular</Typography>
        </Stack>
        {announcements.length === 0 ? (
          <Typography color="text.secondary" sx={{ fontSize: 14 }}>Henüz duyuru yok.</Typography>
        ) : (
          <Stack spacing={2} divider={<Divider />}>
            {announcements.map((a) => (
              <Box key={a._id}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                  {a.pinned && <Chip size="small" color="warning" label="Sabit" />}
                  <Typography fontWeight={800}>{a.title}</Typography>
                </Stack>
                <Typography sx={{ fontSize: 14, color: "text.secondary", whiteSpace: "pre-wrap" }}>
                  {a.body}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>

      {summary.user?.subscriptionTier === "pro_plus" && (
        <Paper sx={{ p: 3, borderRadius: 3, bgcolor: "#fefce8", border: "1px solid #fde047" }}>
          <Typography fontWeight={800} gutterBottom>
            Pro+ günlük sınırsız kalp jokeri
          </Typography>
          <Typography sx={{ fontSize: 13, mb: 1.5 }}>
            Ayda en fazla 4 kez kullan; bugün için sınırsız kalp süresini açanırsan yanlışlarda ❤️ gitmez (
            süre: yerel tarih gününün sonuna kadar). Kalan hak: {" "}
            {Math.max(0, 4 - (summary.user.hearts?.infinityUsesThisMonth ?? 0))} / 4
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
            <Button
              variant="contained"
              color="warning"
              onClick={async () => {
                setInfinityErr("");
                setInfinityMsg("");
                try {
                  const r = await apiFetch("/api/hearts/unlimited-joker", { method: "POST" });
                  if (r.message) setInfinityMsg(r.message);
                  else setInfinityMsg("Sınırsız mod aktifleştirildi.");
                  await load();
                } catch (e) {
                  setInfinityErr(e.message || "Kullanılamadı.");
                }
              }}
            >
              BUGÜN ♥∞ AÇ (Pro+ joker)
            </Button>
            {(infinityMsg || infinityErr) && (
              <Alert severity={infinityErr ? "error" : "success"} sx={{ py: 0.5 }}>
                {infinityErr || infinityMsg}
              </Alert>
            )}
          </Stack>
        </Paper>
      )}

      <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
        <StatCard
          icon={<LocalFireDepartmentIcon sx={{ color: "#f97316" }} />}
          label="Streak"
          value={`${user.streak} gün`}
          sub={`En uzun: ${user.longestStreak} gün`}
        />
        <StatCard
          icon={<Stars sx={{ color: "#3b82f6" }} />}
          label="XP"
          value={user.xp.toLocaleString()}
          sub="Toplam puan"
        />
        <StatCard
          icon={<VerifiedIcon sx={{ color: "#22c55e" }} />}
          label="Seviye üniteleri"
          value={`${units.completed}/${units.total}`}
          sub={`Seviye: ${lp.cefrLevel || user.cefrLevel}`}
        />
        <StatCard
          icon={<EmojiEventsIcon sx={{ color: "#facc15" }} />}
          label="Haftalık başarı"
          value={`%${weekly.averageScore}`}
          sub={`${weekly.completions} alıştırma`}
        />
      </Stack>

      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h6" fontWeight={800}>Bugünkü hedef (aktif ünite)</Typography>
            <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
              Bu ünitede tamamlanmamış her içerik bir kazanım olarak listelenir; hepsini bitirene kadar sırayla çalış.
            </Typography>
          </Box>
          <Chip color="primary" label={`${lp.dailyTargetCount || 0} içerik kaldı`} />
        </Stack>
        {lp.activeUnitTitle ? (
          <Typography sx={{ fontWeight: 700, mb: 1 }}>{lp.activeUnitTitle}</Typography>
        ) : (
          <Typography color="text.secondary" sx={{ mb: 1 }}>Tüm üniteler tamamlandı veya bu seviyede içerik yok.</Typography>
        )}
        <Stack spacing={1}>
          {(lp.todayGoals || []).map((c) => (
            <Paper key={c._id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography fontWeight={700}>{c.title}</Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{c.type}</Typography>
                </Box>
                <Button
                  size="small"
                  variant="contained"
                  component={RouterLink}
                  to={`/dashboard/units/${lp.activeUnitId}/contents/${c._id}`}
                >
                  Başla
                </Button>
              </Stack>
            </Paper>
          ))}
          {lp.todayGoals?.length === 0 && lp.activeUnitId && (
            <Alert severity="success">Bu ünitedeki tüm içerikleri tamamladın. Sonraki ünite açıldı.</Alert>
          )}
        </Stack>
      </Paper>

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" } }}>
        <Stack spacing={3}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" fontWeight={800}>Seviye yolu ({lp.cefrLevel})</Typography>
              <Button component={RouterLink} to="/dashboard/lessons" size="small">Dersler</Button>
            </Stack>
            <Stack spacing={2}>
              {(lp.units || []).map((u) => (
                <Box key={u._id}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Stack direction="row" spacing={1} alignItems="center">
                      {u.locked && <LockIcon fontSize="small" color="warning" />}
                      <Box>
                        <Typography fontWeight={700}>{u.title}</Typography>
                        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                          {u.completed}/{u.total} içerik
                          {u.locked && ` • ${u.lockReason}`}
                        </Typography>
                      </Box>
                    </Stack>
                    {!u.locked && (
                      <Button
                        size="small"
                        variant="outlined"
                        component={RouterLink}
                        to={`/dashboard/units/${u._id}`}
                        disabled={u.total === 0}
                      >
                        {u.done ? "Göz at" : "Devam"}
                      </Button>
                    )}
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={u.locked ? 0 : u.percent}
                    sx={{ mt: 1, height: 6, borderRadius: 2 }}
                  />
                </Box>
              ))}
              {(!lp.units || lp.units.length === 0) && (
                <Typography color="text.secondary">
                  Bu seviyede yayınlanmış ünite yok. Ayarlardan seviyeni değiştir veya yöneticiden içerik iste.
                </Typography>
              )}
            </Stack>
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>Çalışma karşılaştırması</Typography>
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" } }}>
              <ComparisonCard label="Bugün" stats={daily} />
              <ComparisonCard label="Bu hafta" stats={weekly} />
              <ComparisonCard label="Bu ay" stats={monthly} />
            </Box>
          </Paper>
        </Stack>

        <Stack spacing={3}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <EmojiEventsIcon color="warning" />
                <Typography variant="h6" fontWeight={800}>Haftalık lider</Typography>
              </Stack>
              <Button size="small" component={RouterLink} to="/dashboard/leaderboard">Tümü</Button>
            </Stack>
            <Stack spacing={1.5} divider={<Divider />}>
              {leaderboard.entries.length === 0 && (
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>Veri yok.</Typography>
              )}
              {leaderboard.entries.map((p) => (
                <Stack key={p.rank} direction="row" alignItems="center" spacing={1.5}>
                  <Typography sx={{ width: 22, fontWeight: 800, color: p.rank <= 3 ? "warning.main" : "text.secondary" }}>
                    {p.rank}
                  </Typography>
                  <Avatar sx={{ width: 28, height: 28, fontSize: 13 }}>{(p.name[0] || "?").toUpperCase()}</Avatar>
                  <Typography sx={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{p.name}</Typography>
                  <Typography sx={{ fontSize: 13, fontWeight: 800, color: "primary.main" }}>
                    {p.xp.toLocaleString()} XP
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <GroupsIcon color="primary" />
                <Typography variant="h6" fontWeight={800}>Kulüplerim</Typography>
              </Stack>
              <Button size="small" component={RouterLink} to="/dashboard/clubs">Tümü</Button>
            </Stack>
            <Stack spacing={1.5} divider={<Divider />}>
              {myClubs.length === 0 && (
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>Henüz bir kulübe üye değilsin.</Typography>
              )}
              {myClubs.slice(0, 5).map((c) => (
                <Stack key={c._id} direction="row" alignItems="center" spacing={1.5}>
                  <Avatar sx={{ width: 32, height: 32, bgcolor: "primary.main", fontSize: 14 }}>
                    {(c.name || "?")[0].toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1 }}>
                    <Typography
                      component={RouterLink}
                      to={`/dashboard/clubs/${c._id}`}
                      sx={{ fontSize: 14, fontWeight: 700, color: "inherit", textDecoration: "none" }}
                    >
                      {c.name}
                    </Typography>
                    {c.role === "owner" && (
                      <Chip size="small" color="warning" label="Sahip" sx={{ ml: 1, height: 16 }} />
                    )}
                  </Box>
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Stack>
      </Box>
    </Stack>
  );
}

function StatCard({ icon, label, value, sub }) {
  return (
    <Paper sx={{ p: 2.5, borderRadius: 3, flex: 1 }}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: "#f5f6fa" }}>{icon}</Box>
        <Box>
          <Typography sx={{ fontSize: 12, color: "text.secondary", fontWeight: 700, textTransform: "uppercase" }}>
            {label}
          </Typography>
          <Typography sx={{ fontWeight: 800, fontSize: 22 }}>{value}</Typography>
          {sub && <Typography sx={{ fontSize: 12, color: "text.disabled" }}>{sub}</Typography>}
        </Box>
      </Stack>
    </Paper>
  );
}

function ComparisonCard({ label, stats }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Typography sx={{ fontSize: 11, fontWeight: 700, color: "text.secondary", textTransform: "uppercase" }}>
        {label}
      </Typography>
      <Typography sx={{ fontSize: 28, fontWeight: 800, mt: 0.5 }}>%{stats.averageScore}</Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
        <Chip size="small" label={`${stats.completions} alıştırma`} />
        <Chip size="small" label={`${stats.xp} XP`} />
      </Stack>
    </Paper>
  );
}
