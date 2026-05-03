import { useEffect, useState, useCallback } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import FavoriteIcon from "@mui/icons-material/Favorite";
import BoltIcon from "@mui/icons-material/Bolt";
import { apiFetch } from "../../lib/api";
import colors from "../../theme/colors";

function formatRemaining(ms) {
  if (ms <= 0) return "yenileniyor…";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  if (d > 0) return `${d}g ${h}s`;
  return `${h}s`;
}

function displayItemShort(id) {
  if (id === "joker_unlimited_hearts") return "Sınırsız kalp";
  if (id === "joker_xp_boost") return "XP boost";
  return id.replace(/^joker_/, "").replace(/_/g, " ");
}

export default function Shop() {
  const [items, setItems] = useState([]);
  const [promo, setPromo] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        apiFetch("/api/shop/catalog"),
        apiFetch("/api/shop/demo-stats"),
      ]);
      setItems(c.items || []);
      setPromo(p);
      setErr("");
    } catch (e) {
      setErr(e?.message || "Mağaza yüklenemedi.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function buy(itemId) {
    setBusyId(itemId);
    setMsg("");
    setErr("");
    try {
      const r = await apiFetch("/api/shop/purchase-demo", {
        method: "POST",
        body: JSON.stringify({ itemId }),
      });
      setMsg(r.message || "İşlem kaydedildi.");
      if (r.promo) setPromo(r.promo);
      window.dispatchEvent(new Event("ingapp-hearts-refresh"));
    } catch (e) {
      setErr(e?.message || "İstek başarısız.");
    } finally {
      setBusyId("");
    }
  }

  const bar =
    promo && promo.msRemaining != null
      ? Math.min(100, Math.max(0, 100 - (promo.msRemaining / (30 * 86400000)) * 100))
      : 0;

  return (
    <Stack spacing={3} sx={{ maxWidth: 960, mx: "auto", pb: 4 }}>
      <Box>
        <Typography variant="h5" fontWeight={800}>Joker Mağazası</Typography>
        <Typography sx={{ mt: 0.5, color: colors.onSurfaceVariant, fontSize: 14 }}>
          Fiyatlar gösterim; ödeme kapalı — satın alma joker haklarını uygular ve demo istatistiği güncellenir.
          Yeni jokerler için sunucudaki mağaza kataloğuna ürün eklenebilir.
        </Typography>
      </Box>

      {err && (
        <Alert severity="error" onClose={() => setErr("")}>{err}</Alert>
      )}
      {msg && (
        <Alert severity="success" variant="outlined" onClose={() => setMsg("")}>{msg}</Alert>
      )}

      {promo && (
        <Paper
          sx={{
            p: 2,
            borderRadius: 3,
            border: `1px solid ${colors.outlineVariant}55`,
          }}
        >
          <Typography fontWeight={700} sx={{ mb: 1, fontSize: 14 }}>
            Demo mağaza dönemi (30 günlük sayaç)
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 1 }}>
            {Object.entries(promo.clicksThisPeriodByItem || {}).map(([id, n]) => (
              <Chip key={id} size="small" label={`${displayItemShort(id)}: ${n}`} variant="outlined" />
            ))}
            {!Object.keys(promo.clicksThisPeriodByItem || {}).length && (
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>Henüz tıklama yok.</Typography>
            )}
            <Chip
              size="small"
              variant="outlined"
              label={`Sıfırlanmaya ~${formatRemaining(promo.msRemaining)}`}
            />
          </Stack>
          <LinearProgress variant="determinate" value={bar} sx={{ height: 6, borderRadius: 99 }} />
        </Paper>
      )}

      <Divider />

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0,1fr))" },
        }}
      >
        {items.map((it) => (
          <Paper
            key={it.id}
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: `1px solid ${colors.outlineVariant}66`,
              display: "flex",
              flexDirection: "column",
              gap: 1.25,
              transition: "box-shadow .2s ease",
              "&:hover": { boxShadow: "0 8px 24px rgba(43,42,81,0.08)" },
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="flex-start">
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 2,
                  bgcolor: `${colors.primary}12`,
                  color: colors.primary,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {it.id === "joker_unlimited_hearts" ? (
                  <FavoriteIcon fontSize="medium" />
                ) : (
                  <BoltIcon fontSize="medium" />
                )}
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={800} sx={{ fontSize: 17 }}>
                  {it.title}
                </Typography>
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: colors.onSurfaceVariant }}>
                  {it.subtitle}
                </Typography>
              </Box>
              <Typography
                sx={{
                  fontWeight: 900,
                  fontSize: 18,
                  color: colors.primary,
                  letterSpacing: "-0.02em",
                  whiteSpace: "nowrap",
                }}
              >
                {it.priceLabel}
              </Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.45 }}>
              {it.description}
            </Typography>
            <Button
              variant="contained"
              fullWidth
              disabled={busyId === it.id}
              onClick={() => buy(it.id)}
              sx={{ mt: "auto", textTransform: "none", fontWeight: 800 }}
            >
              {busyId === it.id ? "Uygulanıyor…" : "Satın al (demo — ücret alınmaz)"}
            </Button>
          </Paper>
        ))}
      </Box>

    </Stack>
  );
}
