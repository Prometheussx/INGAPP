import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import StarsIcon from "@mui/icons-material/Stars";
import { apiFetch, createEventsConnection, getUser } from "../../lib/api";

const PERIODS = [
  { id: "daily", label: "Günlük" },
  { id: "weekly", label: "Haftalık" },
  { id: "monthly", label: "Aylık" },
  { id: "alltime", label: "Tüm Zamanlar" },
];

export default function StudentLeaderboard() {
  const [period, setPeriod] = useState("weekly");
  const [data, setData] = useState({ entries: [] });
  const me = getUser();

  async function load() {
    const r = await apiFetch(`/api/leaderboard?period=${period}&limit=50`);
    setData(r);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    const es = createEventsConnection((msg) => {
      if (msg.type === "progress_updated" || msg.type === "unit_completed") {
        load();
      }
    });
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const podium = data.entries.slice(0, 3);
  const rest = data.entries.slice(3);

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <EmojiEventsIcon color="warning" />
        <Typography variant="h5" fontWeight={800}>Lider Tablosu</Typography>
      </Stack>

      <Tabs value={period} onChange={(_, v) => setPeriod(v)}>
        {PERIODS.map((p) => (
          <Tab key={p.id} value={p.id} label={p.label} />
        ))}
      </Tabs>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
        }}
      >
        {podium.map((p) => (
          <PodiumCard key={p.rank} entry={p} highlight={me && String(me.id) === String(p.userId)} />
        ))}
      </Box>

      <Paper sx={{ p: 2, borderRadius: 3 }}>
        <Stack divider={<Divider />}>
          {rest.map((p) => (
            <Stack
              key={p.rank}
              direction="row"
              alignItems="center"
              spacing={2}
              sx={{
                py: 1.5,
                px: 1,
                bgcolor: me && String(me.id) === String(p.userId) ? "primary.50" : "transparent",
                borderRadius: 1,
              }}
            >
              <Typography sx={{ width: 32, fontWeight: 800, color: "text.secondary" }}>
                {p.rank}
              </Typography>
              <Avatar sx={{ width: 36, height: 36 }}>{(p.name[0] || "?").toUpperCase()}</Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={700}>{p.name}</Typography>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.25 }}>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <LocalFireDepartmentIcon sx={{ fontSize: 14, color: "#f97316" }} />
                    <Typography sx={{ fontSize: 12 }}>{p.streak || 0}g</Typography>
                  </Stack>
                  {typeof p.averageScore === "number" && (
                    <Chip size="small" label={`Ort. %${p.averageScore}`} />
                  )}
                </Stack>
              </Box>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <StarsIcon sx={{ color: "#3b82f6", fontSize: 18 }} />
                <Typography fontWeight={800}>{p.xp.toLocaleString()}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>XP</Typography>
              </Stack>
            </Stack>
          ))}
          {data.entries.length === 0 && (
            <Typography sx={{ p: 3, textAlign: "center", color: "text.secondary" }}>
              Bu dönem için henüz veri yok. Çalışmaya başla!
            </Typography>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}

function PodiumCard({ entry, highlight }) {
  const colors = ["#facc15", "#94a3b8", "#f97316"];
  const c = colors[entry.rank - 1] || "#94a3b8";
  return (
    <Paper
      sx={{
        p: 3,
        borderRadius: 3,
        textAlign: "center",
        border: highlight ? `2px solid ${c}` : "1px solid #f0f0f0",
        background: highlight ? `${c}10` : "#fff",
      }}
    >
      <Avatar sx={{ width: 60, height: 60, mx: "auto", mb: 1, bgcolor: c, fontSize: 24 }}>
        {entry.rank}
      </Avatar>
      <Typography fontWeight={800}>{entry.name}</Typography>
      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
        {entry.xp.toLocaleString()} XP
      </Typography>
      <Stack direction="row" spacing={2} justifyContent="center" sx={{ mt: 1 }}>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <LocalFireDepartmentIcon sx={{ fontSize: 16, color: "#f97316" }} />
          <Typography sx={{ fontSize: 12, fontWeight: 700 }}>{entry.streak || 0}g</Typography>
        </Stack>
        {typeof entry.averageScore === "number" && (
          <Typography sx={{ fontSize: 12, fontWeight: 700 }}>%{entry.averageScore}</Typography>
        )}
      </Stack>
    </Paper>
  );
}
