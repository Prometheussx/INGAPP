import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import { apiFetch, createEventsConnection } from "../../lib/api";

export default function AdminAnnouncements() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ title: "", body: "", pinned: false });

  async function load() {
    const a = await apiFetch("/api/announcements");
    setList(a);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (msg.type === "announcement_updated") load();
    });
    return () => es.close();
  }, []);

  async function publish() {
    if (!form.title.trim() || !form.body.trim()) return;
    await apiFetch("/api/announcements", {
      method: "POST",
      body: JSON.stringify(form),
    });
    setForm({ title: "", body: "", pinned: false });
    load();
  }

  async function remove(id) {
    if (!confirm("Duyuru silinsin mi?")) return;
    await apiFetch(`/api/announcements/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" fontWeight={800}>Duyurular</Typography>
      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Typography fontWeight={800} sx={{ mb: 2 }}>Yeni duyuru</Typography>
        <Stack spacing={2}>
          <TextField
            label="Başlık"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
          <TextField
            label="İçerik"
            multiline
            minRows={4}
            value={form.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
          />
          <Stack direction="row" spacing={2} alignItems="center">
            <Button
              variant={form.pinned ? "contained" : "outlined"}
              size="small"
              onClick={() => setForm((f) => ({ ...f, pinned: !f.pinned }))}
            >
              Sabitlenmiş
            </Button>
            <Button variant="contained" onClick={publish}>
              Yayınla
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Stack spacing={2}>
        {list.map((a) => (
          <Paper key={a._id} sx={{ p: 2.5, borderRadius: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
              <Box>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                  {a.pinned && <Chip size="small" color="warning" label="Sabit" />}
                  <Typography fontWeight={800}>{a.title}</Typography>
                </Stack>
                <Typography sx={{ whiteSpace: "pre-wrap", color: "text.secondary" }}>{a.body}</Typography>
              </Box>
              <Button color="error" onClick={() => remove(a._id)}>Sil</Button>
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Stack>
  );
}
