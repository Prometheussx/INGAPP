import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import Avatar from "@mui/material/Avatar";
import Chip from "@mui/material/Chip";
import PeopleIcon from "@mui/icons-material/People";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import GroupsIcon from "@mui/icons-material/Groups";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import BlockIcon from "@mui/icons-material/Block";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import { apiFetch, createEventsConnection } from "../../lib/api";

const STAT_DEFS = [
  { key: "users", label: "Toplam Kullanıcı", icon: <PeopleIcon />, color: "#3b82f6" },
  { key: "banned", label: "Banlı", icon: <BlockIcon />, color: "#ef4444" },
  { key: "units", label: "Üniteler", icon: <MenuBookIcon />, color: "#8b5cf6" },
  { key: "contents", label: "İçerikler", icon: <LibraryBooksIcon />, color: "#22c55e" },
  { key: "clubs", label: "Kulüpler", icon: <GroupsIcon />, color: "#f97316" },
  { key: "pendingClubs", label: "Bekleyen Talepler", icon: <HourglassEmptyIcon />, color: "#facc15" },
];

export default function AdminDashboard() {
  const [stats, setStats] = useState({});
  const [topUsers, setTopUsers] = useState([]);

  async function load() {
    const [s, lb] = await Promise.all([
      apiFetch("/api/admin/stats").catch(() => ({})),
      apiFetch("/api/leaderboard?period=alltime&limit=8").catch(() => ({ entries: [] })),
    ]);
    setStats(s);
    setTopUsers(lb.entries);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (
        msg.type === "user_updated" ||
        msg.type === "club_updated" ||
        msg.type === "club_request_updated" ||
        msg.type === "post_updated" ||
        msg.type === "report_updated" ||
        msg.type === "unit_updated" ||
        msg.type === "content_updated" ||
        msg.type === "progress_updated"
      ) {
        load();
      }
    });
    return () => es.close();
  }, []);

  return (
    <Stack spacing={4}>
      <Typography variant="h5" fontWeight={800}>Admin Paneli</Typography>

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
        {STAT_DEFS.map((def) => (
          <Paper key={def.key} sx={{ p: 2.5, borderRadius: 3 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: `${def.color}15`, color: def.color }}>
                {def.icon}
              </Box>
              <Box>
                <Typography sx={{ fontSize: 11, fontWeight: 700, color: "text.secondary", textTransform: "uppercase" }}>
                  {def.label}
                </Typography>
                <Typography sx={{ fontSize: 24, fontWeight: 800 }}>
                  {stats[def.key] ?? 0}
                </Typography>
              </Box>
            </Stack>
          </Paper>
        ))}
      </Box>

      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
          En Aktif Öğrenciler (Tüm Zamanlar)
        </Typography>
        <Stack divider={<Divider />}>
          {topUsers.length === 0 && (
            <Typography sx={{ p: 2, color: "text.secondary" }}>Henüz veri yok.</Typography>
          )}
          {topUsers.map((u) => (
            <Stack key={u.rank} direction="row" alignItems="center" spacing={2} sx={{ py: 1.5 }}>
              <Typography sx={{ width: 28, fontWeight: 800, color: "text.secondary" }}>{u.rank}</Typography>
              <Avatar sx={{ width: 36, height: 36 }}>{(u.name[0] || "?").toUpperCase()}</Avatar>
              <Typography sx={{ flex: 1, fontWeight: 700 }}>{u.name}</Typography>
              <Chip size="small" label={`${u.streak || 0}g streak`} />
              <Typography sx={{ fontWeight: 800, color: "primary.main" }}>
                {u.xp.toLocaleString()} XP
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Paper>
    </Stack>
  );
}
