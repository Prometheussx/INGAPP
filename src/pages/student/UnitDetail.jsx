import { useEffect, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import HeadphonesIcon from "@mui/icons-material/Headphones";
import EditNoteIcon from "@mui/icons-material/EditNote";
import ArticleIcon from "@mui/icons-material/Article";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { apiFetch, createEventsConnection } from "../../lib/api";

const iconMap = {
  listening: <HeadphonesIcon />,
  reading: <ArticleIcon />,
  writing: <EditNoteIcon />,
};

export default function UnitDetail() {
  const { unitId } = useParams();
  const [contents, setContents] = useState([]);
  const [progressByContent, setProgressByContent] = useState({});
  const [accessError, setAccessError] = useState("");

  async function load() {
    setAccessError("");
    try {
      const [contentsData, progressData] = await Promise.all([
        apiFetch(`/api/units/${unitId}/contents`),
        apiFetch(`/api/progress?unitId=${encodeURIComponent(unitId)}`).catch(() => []),
      ]);
      setContents(contentsData);
      const map = {};
      (progressData || []).forEach((p) => {
        map[String(p.contentId)] = p;
      });
      setProgressByContent(map);
    } catch (e) {
      setContents([]);
      setAccessError(e.message || "Üniteye erişilemiyor.");
    }
  }

  useEffect(() => {
    load();
    const es = createEventsConnection((msg) => {
      if (msg.type === "content_updated" && String(msg.unitId) === String(unitId)) load();
      if (msg.type === "progress_updated") load();
    });
    return () => es.close();
  }, [unitId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (accessError) {
    return (
      <Stack spacing={2}>
        <Alert severity="warning">{accessError}</Alert>
        <Button component={RouterLink} to="/dashboard/lessons">
          Öğrenme yoluna dön
        </Button>
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h5" fontWeight={800}>Ünite içerikleri</Typography>
      {contents.map((content) => {
        const prog = progressByContent[String(content._id)];
        const qc = prog?.quizCorrectTotal;
        const qw = prog?.quizWrongTotal;
        const quizStatsShown =
          prog && content.type !== "writing" && (qc !== undefined || qw !== undefined);
        return (
          <Paper key={content._id} sx={{ p: 2.5 }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2}>
              <Stack direction="row" spacing={1} alignItems="center">
                {iconMap[content.type]}
                <Box>
                  <Typography fontWeight={700}>{content.title}</Typography>
                  {quizStatsShown ? (
                    <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 0.5 }}>
                      <Chip size="small" color="success" variant="outlined" label={`Doğru: ${qc ?? 0}`} />
                      <Chip size="small" color="error" variant="outlined" label={`Yanlış: ${qw ?? 0}`} />
                      <Chip size="small" label={`Son skor: ${prog.score ?? "—"}%`} />
                    </Stack>
                  ) : prog ? (
                    <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                      <Chip size="small" label={`Son skor: ${prog.score ?? "—"}%`} />
                    </Stack>
                  ) : null}
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                {prog && <CheckCircleIcon color="success" titleAccess="Tamamlandı" />}
                <Button component={RouterLink} to={`/dashboard/units/${unitId}/contents/${content._id}`}>
                  {prog ? "Tekrar aç" : "Başlat"}
                </Button>
              </Stack>
            </Stack>
          </Paper>
        );
      })}
      {!contents.length && <Typography>Bu ünite için içerik yok.</Typography>}
    </Stack>
  );
}
