import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import { apiFetch, createEventsConnection } from "../../lib/api";
import colors from "../../theme/colors";
import LessonRoadmap from "../../components/student/LessonRoadmap";

export default function Lessons() {
  const [summary, setSummary] = useState(null);

  async function load() {
    const s = await apiFetch("/api/progress/summary");
    setSummary(s);
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (
        msg.type === "unit_updated" ||
        msg.type === "content_updated" ||
        msg.type === "progress_updated" ||
        msg.type === "user_updated"
      ) {
        load();
      }
    });
    return () => es.close();
  }, []);

  if (!summary) return <Typography>Yükleniyor...</Typography>;

  const lp = summary.learningPath || { units: [], cefrLevel: summary.user?.cefrLevel };
  const roadmap = summary.roadmap;

  return (
    <Stack spacing={2}>
      <Box sx={{ pb: 1 }}>
        <Typography variant="h5" fontWeight={800}>Öğrenme yolu</Typography>
        <Typography sx={{ color: colors.onSurfaceVariant, mb: 1 }}>
          Seviyen: <b>{lp.cefrLevel}</b> — aşağıdaki sıra ile ilerliyorsun. Henüz açılmamış bölgeler
          önizleme olarak kilitli durur.
        </Typography>
        <Button sx={{ mt: 0.5 }} component={RouterLink} to="/dashboard/settings" size="small" variant="outlined">
          Dil seviyesi ve profil rozeti ayarları
        </Button>
      </Box>

      <Box sx={{ maxHeight: { xs: "72vh", md: "calc(100vh - 260px)" }, overflowY: "auto", pr: 1 }}>
        {roadmap ? (
          <LessonRoadmap roadmap={roadmap} cefrLevel={lp.cefrLevel} />
        ) : (
          <Typography>Roadmap yüklenemedi.</Typography>
        )}
      </Box>
    </Stack>
  );
}
