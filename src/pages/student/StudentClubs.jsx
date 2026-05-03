import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Divider from "@mui/material/Divider";
import GroupsIcon from "@mui/icons-material/Groups";
import SearchIcon from "@mui/icons-material/Search";
import { apiFetch, createEventsConnection } from "../../lib/api";

export default function StudentClubs() {
  const [clubs, setClubs] = useState([]);
  const [search, setSearch] = useState("");
  const [myClubs, setMyClubs] = useState([]);
  const [requests, setRequests] = useState([]);
  const [openForm, setOpenForm] = useState(false);

  async function load() {
    const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    const [list, mine, mineReq] = await Promise.all([
      apiFetch(`/api/clubs${q}`),
      apiFetch("/api/clubs/mine"),
      apiFetch("/api/clubs/requests/mine"),
    ]);
    setClubs(list);
    setMyClubs(mine);
    setRequests(mineReq);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (msg.type === "club_updated" || msg.type === "club_request_updated") {
        load();
      }
    });
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function joinClub(id) {
    await apiFetch(`/api/clubs/${id}/join`, { method: "POST" });
    load();
  }

  async function leaveClub(id) {
    await apiFetch(`/api/clubs/${id}/leave`, { method: "POST" });
    load();
  }

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Stack direction="row" spacing={1.5} alignItems="center">
          <GroupsIcon color="primary" />
          <Typography variant="h5" fontWeight={800}>Kulüpler</Typography>
        </Stack>
        <Button variant="contained" onClick={() => setOpenForm(true)}>
          Kulüp Açma Talebi
        </Button>
      </Stack>

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" } }}>
        <Stack spacing={2}>
          <TextField
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Kulüp ara..."
            InputProps={{ startAdornment: <SearchIcon sx={{ mr: 1, color: "text.secondary" }} /> }}
            size="small"
          />

          <Stack spacing={1.5}>
            {clubs.map((c) => (
              <Paper key={c._id} sx={{ p: 2.5, borderRadius: 3 }}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Avatar sx={{ bgcolor: "primary.main", width: 48, height: 48 }}>
                    {(c.name || "?")[0].toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography
                        component={RouterLink}
                        to={`/dashboard/clubs/${c._id}`}
                        sx={{ fontWeight: 800, textDecoration: "none", color: "inherit" }}
                      >
                        {c.name}
                      </Typography>
                      {c.topic && <Chip size="small" label={c.topic} />}
                      <Chip size="small" color="info" label={`${c.memberCount} üye`} />
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>
                      {c.description}
                    </Typography>
                  </Box>
                  {c.isMember ? (
                    <Button variant="outlined" color="error" onClick={() => leaveClub(c._id)}>
                      Ayrıl
                    </Button>
                  ) : (
                    <Button variant="contained" onClick={() => joinClub(c._id)}>
                      Katıl
                    </Button>
                  )}
                </Stack>
              </Paper>
            ))}
            {clubs.length === 0 && (
              <Paper sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
                <Typography color="text.secondary">Sonuç bulunamadı.</Typography>
              </Paper>
            )}
          </Stack>
        </Stack>

        <Stack spacing={3}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography fontWeight={800} sx={{ mb: 2 }}>Üyesi olduğun kulüpler</Typography>
            <Stack spacing={1} divider={<Divider />}>
              {myClubs.length === 0 && (
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                  Henüz bir kulübe üye değilsin.
                </Typography>
              )}
              {myClubs.map((c) => (
                <Stack key={c._id} direction="row" alignItems="center" spacing={1.5}>
                  <Avatar sx={{ bgcolor: "primary.main", width: 32, height: 32, fontSize: 14 }}>
                    {(c.name || "?")[0].toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1 }}>
                    <Typography
                      component={RouterLink}
                      to={`/dashboard/clubs/${c._id}`}
                      sx={{ fontWeight: 700, fontSize: 14, textDecoration: "none", color: "inherit" }}
                    >
                      {c.name}
                    </Typography>
                    {c.role === "owner" && (
                      <Chip size="small" color="warning" label="Sahip" sx={{ ml: 1, height: 18 }} />
                    )}
                  </Box>
                </Stack>
              ))}
            </Stack>
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Typography fontWeight={800} sx={{ mb: 2 }}>Açma taleplerim</Typography>
            <Stack spacing={1} divider={<Divider />}>
              {requests.length === 0 && (
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                  Talep yok.
                </Typography>
              )}
              {requests.map((r) => (
                <Box key={r._id}>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography fontWeight={700}>{r.name}</Typography>
                    <Chip
                      size="small"
                      color={r.status === "approved" ? "success" : r.status === "rejected" ? "error" : "warning"}
                      label={r.status === "approved" ? "Onaylandı" : r.status === "rejected" ? "Reddedildi" : "Beklemede"}
                    />
                  </Stack>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{r.topic}</Typography>
                  {r.reviewNote && (
                    <Typography sx={{ fontSize: 12, color: "error.main", mt: 0.5 }}>
                      Not: {r.reviewNote}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          </Paper>
        </Stack>
      </Box>

      <ClubRequestDialog
        open={openForm}
        onClose={() => setOpenForm(false)}
        onCreated={load}
      />
    </Stack>
  );
}

function ClubRequestDialog({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ name: "", topic: "", reason: "", description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/clubs/requests", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ name: "", topic: "", reason: "", description: "" });
      onClose();
      onCreated?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Kulüp Açma Talebi</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Kulüp adı"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <TextField
            label="Konu / kategori"
            value={form.topic}
            onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
            helperText="Örn. Konuşma pratiği, IELTS, İngilizce filmler..."
          />
          <TextField
            label="Açma gerekçesi"
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            multiline
            minRows={3}
            helperText="Bu kulübü neden açmak istiyorsun?"
          />
          <TextField
            label="Kısa açıklama"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            multiline
            minRows={2}
          />
          {error && <Typography color="error" sx={{ fontSize: 13 }}>{error}</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Vazgeç</Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={busy || !form.name.trim() || !form.topic.trim() || !form.reason.trim()}
        >
          Gönder
        </Button>
      </DialogActions>
    </Dialog>
  );
}
