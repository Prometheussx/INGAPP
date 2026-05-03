import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import LockIcon from "@mui/icons-material/Lock";

const ZONE_COLORS = {
  A1: "#22c55e",
  A2: "#84cc16",
  B1: "#eab308",
  B2: "#f97316",
  C1: "#ef4444",
  C2: "#9333ea",
};

function Dot({ unit, sx }) {
  const done = unit.done;
  const locked = unit.locked || unit.previewLocked;
  const ac = locked ? "#e2e8f0" : done ? ZONE_COLORS[unit.level] || "#6366f1" : "#fff";
  const border = locked ? "#cbd5e1" : done ? ZONE_COLORS[unit.level] || "#6366f1" : "#6366f1";

  const inner = (
    <Box
      sx={{
        width: 56,
        height: 56,
        borderRadius: "50%",
        border: `4px solid ${border}`,
        bgcolor: ac,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: locked ? "none" : done ? `0 4px 14px ${border}55` : "0 8px 20px rgba(99,102,241,0.35)",
        transition: "transform 0.2s ease",
        "&:hover": locked ? {} : { transform: "scale(1.06)" },
        ...sx,
      }}
    >
      {locked ? (
        <LockIcon sx={{ color: "#94a3b8", fontSize: 26 }} />
      ) : (
        <Typography sx={{ fontSize: 11, fontWeight: 900, color: "#0f172a", textAlign: "center", px: 0.5 }}>
          {unit.completed}/{unit.total || "—"}
        </Typography>
      )}
    </Box>
  );

  if (locked) {
    return (
      <Tooltip title={unit.lockReason || "Kilitli"}>
        {inner}
      </Tooltip>
    );
  }

  return (
    <Tooltip title={`${unit.title} — doğru:${unit.completed} / ${unit.total || "?"}`}>
      <Box component={RouterLink} to={`/dashboard/units/${unit._id}`} sx={{ textDecoration: "none", color: "inherit" }}>
        {inner}
      </Box>
    </Tooltip>
  );
}

/** Track aligns with alternating unit positions (mui spacing 2 = 16px, dot ø56 → center ±28). */
const ROAD_TRACK_W = 420;
const ROAD_DOT_R = 28;
const ROAD_SIDE_PAD = 16;
const CX_LEFT = ROAD_SIDE_PAD + ROAD_DOT_R;
const CX_RIGHT = ROAD_TRACK_W - ROAD_SIDE_PAD - ROAD_DOT_R;

/**
 * Üniteler sırayla solda / sağda; çizgi her zaman bir kolonun altından diğerine tam uzanır.
 */
function Connector({ fromOddColumn }) {
  const cxStart = fromOddColumn ? CX_RIGHT : CX_LEFT;
  const cxEnd = fromOddColumn ? CX_LEFT : CX_RIGHT;
  const h = 52;
  const yTop = 2;
  const yMid = 28;
  const yBot = h - 2;

  const d = `M ${cxStart} ${yTop} L ${cxStart} ${yMid} L ${cxEnd} ${yMid} L ${cxEnd} ${yBot}`;

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: ROAD_TRACK_W,
        mx: "auto",
        height: h,
        flexShrink: 0,
        overflow: "visible",
      }}
    >
      <Box
        component="svg"
        viewBox={`0 0 ${ROAD_TRACK_W} ${h}`}
        preserveAspectRatio="xMidYMid meet"
        xmlns="http://www.w3.org/2000/svg"
        sx={{ display: "block", width: "100%", height: h, overflow: "visible" }}
      >
        <path
          d={d}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth={3}
          strokeDasharray="8 12"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </Box>
    </Box>
  );
}

export default function LessonRoadmap({ roadmap, cefrLevel }) {
  const areas = roadmap?.areas || [];
  if (!areas.length) return <Typography>Yol haritası için henüz veri yok.</Typography>;

  return (
    <Stack spacing={4} sx={{ pb: 10 }}>
      {areas.map((area) => {
        const hue = ZONE_COLORS[area.level] || "#6366f1";
        return (
          <Paper
            key={area.level}
            elevation={0}
            sx={{
              p: { xs: 2, sm: 3 },
              borderRadius: 4,
              background: area.lockedRegion
                ? `linear-gradient(165deg,#f8fafc 0%,${hue}08 90%)`
                : `linear-gradient(165deg,#ffffff 0%,${hue}18 92%)`,
              border: area.lockedRegion ? "1px dashed #cbd5e1" : `1px solid ${hue}40`,
              position: "relative",
              overflow: "hidden",
              opacity: area.lockedRegion ? 0.92 : 1,
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
              <Chip
                sx={{ bgcolor: hue, color: "#fff", fontWeight: 800 }}
                label={`Bölüm ${area.level}`}
              />
              {area.lockedRegion && <Chip variant="outlined" size="small" label="Önizleme — kilitli" />}
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                {area.lockedRegion
                  ? "Profilindeki dil hedefini yüksettiğinde sırayla açılacaksın."
                  : `Hedef dil bölümüne kadarki yoldasın (${cefrLevel || "?"})`}
              </Typography>
            </Stack>

            {!area.units?.length ? (
              <Typography color="text.secondary">Henüz bu bölümde ünite bulunmuyor.</Typography>
            ) : (
              <Stack alignItems="center" sx={{ maxWidth: 420, mx: "auto", pt: 1 }}>
                {area.units.map((u, i) => (
                  <Box key={u._id} sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <Box sx={{ alignSelf: i % 2 === 0 ? "flex-start" : "flex-end", mr: i % 2 === 0 ? 0 : 2, ml: i % 2 === 0 ? 2 : 0 }}>
                      <Typography sx={{ fontSize: 11, fontWeight: 700, color: "#64748b", mb: 0.75, maxWidth: 220 }}>
                        {u.title}
                      </Typography>
                      <Dot unit={{ ...u, level: area.level }} />
                    </Box>
                    {i < area.units.length - 1 && <Connector fromOddColumn={i % 2 !== 0} />}
                  </Box>
                ))}
              </Stack>
            )}
          </Paper>
        );
      })}
    </Stack>
  );
}
