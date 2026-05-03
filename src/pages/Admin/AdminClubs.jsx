import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import Divider from "@mui/material/Divider";
import Avatar from "@mui/material/Avatar";
import IconButton from "@mui/material/IconButton";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { apiFetch, createEventsConnection } from "../../lib/api";

export default function AdminClubs() {
  const [tab, setTab] = useState("requests");
  const [requests, setRequests] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [search, setSearch] = useState("");

  async function load() {
    const [reqs, list] = await Promise.all([
      apiFetch("/api/clubs/requests/all"),
      apiFetch(`/api/clubs${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    ]);
    setRequests(reqs);
    setClubs(list);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (msg.type === "club_updated" || msg.type === "club_request_updated") load();
    });
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function approve(id) {
    await apiFetch(`/api/clubs/requests/${id}/approve`, { method: "POST" });
    load();
  }

  async function reject(id) {
    const note = prompt("Red sebebi (opsiyonel):") || "";
    await apiFetch(`/api/clubs/requests/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ note }),
    });
    load();
  }

  async function deleteClub(id) {
    if (!confirm("Kulübü silmek istediğine emin misin?")) return;
    await apiFetch(`/api/clubs/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" fontWeight={800}>Kulüp Yönetimi</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)}>
        <Tab value="requests" label={`Talepler (${requests.filter((r) => r.status === "pending").length})`} />
        <Tab value="clubs" label={`Kulüpler (${clubs.length})`} />
      </Tabs>

      {tab === "requests" && (
        <Stack spacing={2}>
          {requests.length === 0 && (
            <Paper sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
              <Typography color="text.secondary">Talep yok.</Typography>
            </Paper>
          )}
          {requests.map((r) => (
            <Paper key={r._id} sx={{ p: 3, borderRadius: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography fontWeight={800}>{r.name}</Typography>
                    <Chip size="small" label={r.topic} />
                    <Chip
                      size="small"
                      color={r.status === "approved" ? "success" : r.status === "rejected" ? "error" : "warning"}
                      label={r.status}
                    />
                  </Stack>
                  <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>
                    Talep eden: {r.requestedBy?.displayName || r.requestedBy?.email}
                  </Typography>
                </Box>
                {r.status === "pending" && (
                  <Stack direction="row" spacing={1}>
                    <Button variant="contained" color="success" onClick={() => approve(r._id)}>
                      Onayla
                    </Button>
                    <Button variant="outlined" color="error" onClick={() => reject(r._id)}>
                      Reddet
                    </Button>
                  </Stack>
                )}
              </Stack>
              <Divider sx={{ my: 2 }} />
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary", textTransform: "uppercase" }}>
                  Gerekçe
                </Typography>
                <Typography sx={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{r.reason}</Typography>
              </Box>
              {r.description && (
                <Box sx={{ mt: 1.5 }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary", textTransform: "uppercase" }}>
                    Açıklama
                  </Typography>
                  <Typography sx={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{r.description}</Typography>
                </Box>
              )}
              {r.reviewNote && (
                <Typography sx={{ fontSize: 12, color: "error.main", mt: 1 }}>
                  Red notu: {r.reviewNote}
                </Typography>
              )}
            </Paper>
          ))}
        </Stack>
      )}

      {tab === "clubs" && (
        <Stack spacing={2}>
          <TextField
            size="small"
            placeholder="Kulüp ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {clubs.map((c) => (
            <Paper key={c._id} sx={{ p: 2.5, borderRadius: 3 }}>
              <Stack direction="row" alignItems="center" spacing={2}>
                <Avatar sx={{ bgcolor: "primary.main" }}>{(c.name || "?")[0].toUpperCase()}</Avatar>
                <Box sx={{ flex: 1 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography fontWeight={800}>{c.name}</Typography>
                    {c.topic && <Chip size="small" label={c.topic} />}
                    <Chip size="small" color="info" label={`${c.memberCount} üye`} />
                  </Stack>
                  <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{c.description}</Typography>
                </Box>
                <IconButton color="error" onClick={() => deleteClub(c._id)} title="Kulübü sil">
                  <DeleteOutlineIcon />
                </IconButton>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
