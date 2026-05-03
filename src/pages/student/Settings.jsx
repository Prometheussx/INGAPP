import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { apiFetch, saveSession, clearSession, getToken } from "../../lib/api";
import { useNavigate } from "react-router-dom";

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];
const TIERS = [
  { value: "free", label: "Standart — 10 kalp, yenileme ~30 dk" },
  { value: "pro", label: "Pro — 20 kalp, yenileme ~10 dk (demo seçim)" },
  { value: "pro_plus", label: "Pro+ — 50 kalp, yenileme ~5 dk + aylık jokerler (demo)" },
];

export default function Settings() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [cefrLevel, setCefrLevel] = useState("B1");
  const [bio, setBio] = useState("");
  const [subscriptionTier, setSubscriptionTier] = useState("free");
  const [featuredBadgeId, setFeaturedBadgeId] = useState("");
  const [badgesEarned, setBadgesEarned] = useState([]);
  const [badgeDefs, setBadgeDefs] = useState([]);
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdInfo, setPwdInfo] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdBusy, setPwdBusy] = useState(false);
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);

  function badgeLabel(badgeId) {
    const d = badgeDefs.find((b) => b.id === badgeId);
    return d ? `${d.emoji} ${d.label}` : badgeId;
  }

  async function load() {
    setError("");
    try {
      const [u, defs] = await Promise.all([
        apiFetch("/api/auth/me"),
        apiFetch("/api/badges").catch(() => []),
      ]);
      setBadgeDefs(Array.isArray(defs) ? defs : []);
      setDisplayName(u.displayName || "");
      setCefrLevel(u.cefrLevel || "B1");
      setBio(u.bio || "");
      setSubscriptionTier(u.subscriptionTier || "free");
      setFeaturedBadgeId(u.featuredBadgeId || "");
      setBadgesEarned(u.badgesEarned || []);
      setEmail(u.email || "");
    } catch (e) {
      setError(e.message || "Profil yüklenemedi.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveProfile() {
    setInfo("");
    setError("");
    try {
      const u = await apiFetch("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName,
          cefrLevel,
          bio,
          subscriptionTier,
          featuredBadgeId: featuredBadgeId || "",
        }),
      });
      const token = getToken();
      saveSession(token, {
        id: String(u._id ?? u.id),
        email: u.email,
        role: u.role,
        displayName: u.displayName,
        xp: u.xp,
        streak: u.streak,
        cefrLevel: u.cefrLevel ?? "B1",
        subscriptionTier: u.subscriptionTier ?? "free",
        bio: u.bio ?? "",
        featuredBadgeId: u.featuredBadgeId ?? "",
        badgesEarned: u.badgesEarned ?? [],
        heartsState: u.heartsState,
      });
      setInfo("Profil kaydedildi.");
    } catch (e) {
      setError(e.message);
    }
  }

  async function changePassword() {
    setPwdInfo("");
    setPwdError("");
    if (newPassword.length < 6) {
      setPwdError("Yeni şifre en az 6 karakter olmalı.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError("Yeni şifreler uyuşmuyor.");
      return;
    }
    setPwdBusy(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdInfo("Şifren başarıyla güncellendi.");
    } catch (e) {
      setPwdError(e.message);
    } finally {
      setPwdBusy(false);
    }
  }

  function logout() {
    clearSession();
    navigate("/");
  }

  const eye = (visible, toggle) => ({
    endAdornment: (
      <InputAdornment position="end">
        <IconButton onClick={() => toggle((v) => !v)} edge="end" size="small" aria-label="şifre göster">
          {visible ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
        </IconButton>
      </InputAdornment>
    ),
  });

  const featuredLabel = featuredBadgeId ? badgeLabel(featuredBadgeId) : "";

  const initial =
    (displayName || email || "Ö")[0]?.toUpperCase() || "Ö";

  return (
    <Box sx={{ maxWidth: 720, mx: "auto" }}>
      <Typography variant="h5" fontWeight={800} sx={{ mb: 0.5 }}>
        Ayarlar
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        İsmini, seviyeni ve güvenlik ayarlarını buradan güncelle.
      </Typography>

      {info && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setInfo("")}>{info}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}

      <Paper sx={{ p: 3, borderRadius: 3, mb: 3 }}>
        <Stack direction="row" spacing={3} alignItems="center" sx={{ mb: 3 }}>
          <Box sx={{ position: "relative", display: "inline-block" }}>
            <Avatar sx={{ width: 64, height: 64, bgcolor: "primary.main", fontSize: 24 }}>{initial}</Avatar>
            {featuredLabel && (
              <Chip
                size="small"
                color="warning"
                sx={{
                  position: "absolute",
                  right: -12,
                  bottom: -12,
                  fontWeight: 800,
                  boxShadow: 2,
                  maxWidth: 140,
                  "& .MuiChip-label": { px: 1, overflow: "hidden", textOverflow: "ellipsis" },
                }}
                label={featuredLabel}
              />
            )}
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700 }}>{email}</Typography>
            <Typography variant="caption" color="text.secondary">E-posta değiştirilemez.</Typography>
          </Box>
        </Stack>
        <Divider sx={{ mb: 3 }} />
        <Typography fontWeight={800} sx={{ mb: 2 }}>Profil</Typography>
        <Stack spacing={2}>
          <TextField
            label="İsim"
            fullWidth
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            helperText="Uygulamada böyle görüneceksin."
          />
          <TextField
            select
            fullWidth
            label="İngilizce seviyem (CEFR)"
            value={cefrLevel}
            onChange={(e) => setCefrLevel(e.target.value)}
            helperText="A1 senin profilinin kapsama alanındaki ilk bölüm; üst seviye bölgeleri sonradan açabilirsin."
          >
            {CEFR.map((x) => (
              <MenuItem key={x} value={x}>{x}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            fullWidth
            label="Üyelik (demo / test)"
            value={subscriptionTier}
            onChange={(e) => setSubscriptionTier(e.target.value)}
          >
            {TIERS.map((t) => (
              <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
            ))}
          </TextField>
          <TextField
            label="Kısa biyografi"
            multiline
            minRows={3}
            fullWidth
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            helperText="Profilin ve toplulukta kullanıcı kartlarında kullanılacak birkaç satır."
          />
          <TextField
            select
            fullWidth
            label="Vurgulanan rozet (profil kartı sağ alt)"
            value={featuredBadgeId}
            onChange={(e) => setFeaturedBadgeId(e.target.value)}
            helperText="Yalnızca kazandığın rozetler seçilebilir."
          >
            <MenuItem value="">(Hiçbiri)</MenuItem>
            {badgesEarned.map((b) => (
              <MenuItem key={b.badgeId} value={b.badgeId}>
                {badgeLabel(b.badgeId)}
              </MenuItem>
            ))}
          </TextField>
          <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary" }}>
            Kazandığın rozetler
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            {!badgesEarned.length ? (
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Henüz rozet listesi boş.</Typography>
            ) : (
              badgesEarned.map((b) => (
                <Chip key={String(b._id || b.badgeId)} variant="outlined" label={badgeLabel(b.badgeId)} />
              ))
            )}
          </Stack>
          <Stack direction="row" spacing={2}>
            <Button variant="contained" onClick={saveProfile}>Profili kaydet</Button>
            <Button variant="outlined" color="error" onClick={logout}>Çıkış Yap</Button>
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Typography fontWeight={800} sx={{ mb: 0.5 }}>Şifre yenileme</Typography>
        <Typography color="text.secondary" sx={{ mb: 2, fontSize: 14 }}>
          Önce güncel şifreni doğrula, sonra yeni şifreyi gir.
        </Typography>

        {pwdInfo && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setPwdInfo("")}>{pwdInfo}</Alert>
        )}
        {pwdError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setPwdError("")}>{pwdError}</Alert>
        )}

        <Stack spacing={2} sx={{ maxWidth: 480 }}>
          <TextField
            label="Mevcut şifre"
            fullWidth
            type={showCur ? "text" : "password"}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            slotProps={{
              input: eye(showCur, setShowCur),
            }}
          />
          <TextField
            label="Yeni şifre"
            fullWidth
            type={showNew ? "text" : "password"}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            helperText="En az 6 karakter."
            slotProps={{
              input: eye(showNew, setShowNew),
            }}
          />
          <TextField
            label="Yeni şifre (tekrar)"
            fullWidth
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
          <Button
            variant="contained"
            color="secondary"
            onClick={changePassword}
            disabled={
              pwdBusy || !currentPassword || !newPassword || !confirmPassword
            }
          >
            {pwdBusy ? "Güncelleniyor…" : "Şifreyi güncelle"}
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
