import { useEffect, useState, useCallback } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { apiFetch } from "../../lib/api";

function formatRemaining(ms) {
  if (ms <= 0) return "Dönem yenileniyor…";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d} gün ${h} sa`;
  if (h > 0) return `${h} sa ${m} dk`;
  return `${m} dk`;
}

const PLANS = [
  {
    key: "pro",
    title: "Pro",
    price: "$5",
    subtitle: "Daha çok kalp, daha hızlı yenileme",
    bullets: ["Günlük 20 kalbe kadar", "Kalpler ~10 dakikada bir yenilenir", "Yoğun pratik için"],
  },
  {
    key: "pro_plus",
    title: "Pro+",
    price: "$10",
    subtitle: "Maksimum esneklik",
    bullets: ["50 kalbe kadar", "~5 dakikada yenileme", "Ayda 4 kez günlük sınırsız joker"],
  },
];

export default function Premium() {
  const [promo, setPromo] = useState(null);
  const [msg, setMsg] = useState("");
  const [promoErr, setPromoErr] = useState("");
  const [actionErr, setActionErr] = useState("");

  const loadPromo = useCallback(async () => {
    try {
      const p = await apiFetch("/api/premium/promo-stats");
      setPromo(p);
      setPromoErr("");
    } catch (e) {
      setPromo(null);
      setPromoErr(e?.message || "Kampanya bilgisi alınamadı.");
    }
  }, []);

  useEffect(() => {
    loadPromo();
    const t = setInterval(loadPromo, 60000);
    return () => clearInterval(t);
  }, [loadPromo]);

  async function fakeBuy(planKey) {
    setMsg("");
    setActionErr("");
    try {
      const r = await apiFetch("/api/premium/demo-click", { method: "POST" });
      setMsg(`${r.message} (Seçilen plan: ${planKey})`);
      if (r.promo) setPromo(r.promo);
    } catch (e) {
      setActionErr(e.message || "İstek başarısız.");
    }
  }

  const periodProgress = promo
    ? Math.min(100, Math.max(0, 100 - (promo.msRemaining / (30 * 86400000)) * 100))
    : 0;

  return (
    <Stack spacing={3} sx={{ maxWidth: 900, mx: "auto" }}>
      <Box>
        <Typography variant="h5" fontWeight={800}>Premium</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Fiyatlar gösterim amaçlıdır; ödeme entegrasyonu henüz yok. “Satın al” tıklamaları yalnızca
          ilgi sayacını artırır ve <b>30 günde bir</b> sıfırlanır.
        </Typography>
      </Box>

      {promo && (
        <Paper sx={{ p: 2.5, borderRadius: 3, bgcolor: "#f8fafc" }}>
          <Typography fontWeight={700} sx={{ mb: 1 }}>Kampanya dönemi (demo sayaç)</Typography>
          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" sx={{ mb: 1 }}>
            <Chip color="primary" label={`Bu dönem tıklama: ${promo.clickCountThisPeriod}`} />
            <Chip variant="outlined" label={`Sıfırlanmaya: ${formatRemaining(promo.msRemaining)}`} />
          </Stack>
          <LinearProgress variant="determinate" value={periodProgress} sx={{ height: 8, borderRadius: 99 }} />
          <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 1 }}>
            Her 30 günlük pencerede sayaç sıfırlanır; gerçek ödeme açıldığında bu alan faturalandırma ile değiştirilebilir.
          </Typography>
        </Paper>
      )}

      {msg && <Alert severity="info" onClose={() => setMsg("")}>{msg}</Alert>}
      {promoErr && (
        <Alert severity="error" onClose={() => setPromoErr("")}>{promoErr}</Alert>
      )}
      {actionErr && (
        <Alert severity="error" onClose={() => setActionErr("")}>{actionErr}</Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
        }}
      >
        {PLANS.map((plan) => (
          <Paper
            key={plan.key}
            elevation={3}
            sx={{
              p: 3,
              borderRadius: 4,
              border: plan.key === "pro_plus" ? "2px solid #a78bfa" : "1px solid #e2e8f0",
              background:
                plan.key === "pro_plus"
                  ? "linear-gradient(160deg,#faf5ff 0%,#fff 55%)"
                  : "#fff",
            }}
          >
            <Stack spacing={1.5}>
              <Typography fontWeight={900} variant="h6">{plan.title}</Typography>
              <Typography variant="h3" fontWeight={900} color="primary.main">
                {plan.price}
              </Typography>
              <Typography color="text.secondary" sx={{ fontSize: 14 }}>{plan.subtitle}</Typography>
              <Stack spacing={0.75} sx={{ py: 1 }}>
                {plan.bullets.map((b) => (
                  <Stack key={b} direction="row" spacing={1} alignItems="center">
                    <CheckCircleIcon color="success" sx={{ fontSize: 18 }} />
                    <Typography sx={{ fontSize: 14 }}>{b}</Typography>
                  </Stack>
                ))}
              </Stack>
              <Button
                variant="contained"
                size="large"
                color={plan.key === "pro_plus" ? "secondary" : "primary"}
                onClick={() => fakeBuy(plan.key)}
              >
                Satın al (demo — işlem yapılmaz)
              </Button>
            </Stack>
          </Paper>
        ))}
      </Box>

      <Alert severity="warning">
        Gerçek üyelik için yönetici panelinden veya ileride ödeme sağlayıcısından atanacak. Ayarlardaki “demo üyelik” alanı test içindir.
      </Alert>
    </Stack>
  );
}
