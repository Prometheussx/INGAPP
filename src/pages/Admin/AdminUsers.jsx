import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import { apiFetch, createEventsConnection } from "../../lib/api";

const TIER_LABEL = { free: "Standart", pro: "Pro", pro_plus: "Pro+" };

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [badgeCatalog, setBadgeCatalog] = useState([]);

  useEffect(() => {
    apiFetch("/api/badges")
      .then((d) => setBadgeCatalog(Array.isArray(d) ? d : []))
      .catch(() => setBadgeCatalog([]));
  }, []);

  async function load() {
    const u = await apiFetch(`/api/admin/users${search ? `?search=${encodeURIComponent(search)}` : ""}`);
    setUsers(u);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (msg.type === "user_updated") load();
    });
    return () => es.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function ban(u) {
    const reason = prompt("Ban sebebi:");
    if (reason === null) return;
    await apiFetch(`/api/admin/users/${u._id}/ban`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    load();
  }

  async function unban(u) {
    await apiFetch(`/api/admin/users/${u._id}/unban`, { method: "POST" });
    load();
  }

  async function setTier(u, tier) {
    await apiFetch(`/api/admin/users/${u._id}/subscription`, {
      method: "PATCH",
      body: JSON.stringify({ subscriptionTier: tier }),
    });
    load();
  }

  async function grantBadge(u, badgeId) {
    await apiFetch(`/api/admin/users/${u._id}/badges`, {
      method: "POST",
      body: JSON.stringify({ badgeId }),
    });
    load();
  }

  async function removeBadge(u, badgeId) {
    await apiFetch(`/api/admin/users/${u._id}/badges/${encodeURIComponent(badgeId)}`, {
      method: "DELETE",
    });
    load();
  }

  function badgeTitle(id) {
    const d = badgeCatalog.find((b) => b.id === id);
    return { emoji: d?.emoji || "🏷️", label: d?.label || id };
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" fontWeight={800}>Kullanıcılar</Typography>
      <TextField
        size="small"
        placeholder="E-posta veya isim ara..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <Paper sx={{ p: 1, borderRadius: 3 }}>
        <Stack divider={<Divider />}>
          {users.map((u) => (
            <Stack key={u._id} direction="row" alignItems="center" spacing={2} sx={{ p: 2 }}>
              <Avatar sx={{ bgcolor: u.banned ? "error.main" : "primary.main" }}>
                {((u.displayName || u.email || "?")[0] || "?").toUpperCase()}
              </Avatar>
              <Box sx={{ flex: 1 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography fontWeight={700}>{u.displayName || u.email}</Typography>
                  <Chip size="small" label={u.role} color={u.role === "admin" ? "warning" : "default"} />
                  {u.banned && <Chip size="small" color="error" label="Banlı" />}
                </Stack>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{u.email}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                  <Chip size="small" label={`${u.xp || 0} XP`} />
                  <Chip size="small" label={`${u.streak || 0}g streak`} />
                  <Chip
                    size="small"
                    color={u.subscriptionTier === "pro_plus" ? "secondary" : u.subscriptionTier === "pro" ? "primary" : "default"}
                    label={TIER_LABEL[u.subscriptionTier] || TIER_LABEL.free}
                  />
                </Stack>
                {u.banned && u.banReason && (
                  <Typography sx={{ fontSize: 12, color: "error.main", mt: 0.5 }}>
                    {u.banReason}
                  </Typography>
                )}
                <Box sx={{ mt: 1.5 }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 700, color: "text.secondary", mb: 0.75 }}>
                    Rozetler
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                    {(u.badgesEarned || []).map((be) => {
                      const bt = badgeTitle(be.badgeId);
                      return (
                        <Chip
                          key={`${u._id}-${be.badgeId}`}
                          size="small"
                          label={`${bt.emoji} ${bt.label}`}
                          onDelete={() => removeBadge(u, be.badgeId)}
                        />
                      );
                    })}
                    {!(u.badgesEarned || []).length && (
                      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                        Rozet atanmamış.
                      </Typography>
                    )}
                  </Stack>
                  <FormControl size="small" sx={{ minWidth: 240 }}>
                    <InputLabel>Rozet ekle</InputLabel>
                    <Select
                      label="Rozet ekle"
                      value="_none_"
                      onChange={(e) => {
                        const bid = e.target.value;
                        if (bid !== "_none_") grantBadge(u, bid);
                      }}
                      displayEmpty
                    >
                      <MenuItem value="_none_">
                        — Katalogdan seç —
                      </MenuItem>
                      {badgeCatalog
                        .filter((b) => !(u.badgesEarned || []).some((x) => x.badgeId === b.id))
                        .map((b) => (
                          <MenuItem key={b.id} value={b.id}>
                            {b.emoji} {b.label}
                          </MenuItem>
                        ))}
                    </Select>
                  </FormControl>
                </Box>
              </Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <FormControl size="small" sx={{ minWidth: 130 }} disabled={u.role === "admin"}>
                  <InputLabel>Paket</InputLabel>
                  <Select
                    label="Paket"
                    value={u.subscriptionTier || "free"}
                    onChange={(e) => setTier(u, e.target.value)}
                  >
                    <MenuItem value="free">{TIER_LABEL.free}</MenuItem>
                    <MenuItem value="pro">{TIER_LABEL.pro}</MenuItem>
                    <MenuItem value="pro_plus">{TIER_LABEL.pro_plus}</MenuItem>
                  </Select>
                </FormControl>
                {u.role !== "admin" &&
                  (u.banned ? (
                    <Button variant="outlined" onClick={() => unban(u)}>Banı Kaldır</Button>
                  ) : (
                    <Button variant="outlined" color="error" onClick={() => ban(u)}>Banla</Button>
                  ))}
              </Stack>
            </Stack>
          ))}
          {users.length === 0 && (
            <Typography sx={{ p: 3, textAlign: "center", color: "text.secondary" }}>
              Kullanıcı bulunamadı.
            </Typography>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
