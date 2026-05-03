import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import TextField from "@mui/material/TextField";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import CircularProgress from "@mui/material/CircularProgress";
import Chip from "@mui/material/Chip";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { apiFetch } from "../../lib/api";
import LessonQuiz from "../../components/student/LessonQuiz";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function safe(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    if (typeof value.text === "string") return value.text;
    if (typeof value.option === "string") return value.option;
    if (typeof value.value === "string") return value.value;
    if (typeof value.label === "string") return value.label;
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
}

function AudioPiece({ af, index }) {
  const [open, setOpen] = useState(false);
  const src = audioSrcFromFile(af);
  const speaker = safe(af?.speaker);
  const text = safe(af?.text);
  const filename = safe(af?.filename) || safe(af?.name) || `parça ${index + 1}`;
  return (
    <Box sx={{ p: 1.25, border: "1px solid #eee", borderRadius: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Box>
          <Typography sx={{ fontSize: 12, fontWeight: 700 }}>
            {filename} {speaker && <span style={{ color: "#666" }}>• {speaker}</span>}
          </Typography>
        </Box>
        {text && (
          <IconButton size="small" onClick={() => setOpen((v) => !v)}>
            {open ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
          </IconButton>
        )}
      </Stack>
      {src ? (
        <audio controls src={src} style={{ width: "100%", marginTop: 4 }} />
      ) : (
        <Typography sx={{ fontSize: 11, color: "error.main" }}>
          Ses verisi bulunamadı (alan adı: {Object.keys(af || {}).join(", ")})
        </Typography>
      )}
      <Collapse in={open} unmountOnExit>
        <Typography sx={{ fontSize: 13, mt: 1, color: "text.secondary" }}>{text}</Typography>
      </Collapse>
    </Box>
  );
}

function audioSrcFromFile(af) {
  const raw =
    af.audio_data ||
    af.audioData ||
    af.audio_base64 ||
    af.audioBase64 ||
    af.base64 ||
    af.audio ||
    af.wav_base64 ||
    af.wavBase64 ||
    af.data ||
    af.content ||
    af.url ||
    "";
  if (!raw) return "";
  if (typeof raw === "string" && raw.startsWith("data:")) return raw;
  if (typeof raw === "string" && /^https?:\/\//i.test(raw)) return raw;
  return `data:audio/wav;base64,${raw}`;
}

export default function ContentDetail() {
  const { unitId, contentId } = useParams();
  const navigate = useNavigate();
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState("");
  const [heartsPack, setHeartsPack] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setAccessError("");
      try {
        const items = await apiFetch(`/api/units/${unitId}/contents`);
        if (!cancelled) setContent(items.find((x) => x._id === contentId) || null);
      } catch (e) {
        if (!cancelled) {
          setAccessError(e.message || "Erişim yok.");
          setContent(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [unitId, contentId]);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/hearts")
      .then((h) => {
        if (!cancelled) setHeartsPack(h);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [unitId, contentId]);

  async function saveProgress(score, extra = {}) {
    try {
      await apiFetch("/api/progress", {
        method: "POST",
        body: JSON.stringify({ unitId, contentId, score, ...extra }),
      });
      const h = await apiFetch("/api/hearts").catch(() => null);
      if (h) setHeartsPack(h);
    } catch {
      // ignore
    }
  }

  const unlimited = heartsPack?.unlimitedUntil && new Date(heartsPack.unlimitedUntil) > new Date();
  const canPractice = unlimited || (heartsPack && heartsPack.hearts > 0);

  if (loading) return <CircularProgress />;
  if (accessError) {
    return (
      <Stack spacing={2}>
        <Alert severity="warning">{accessError}</Alert>
        <Button onClick={() => navigate(`/dashboard/units/${unitId}`)}>Üniteye Dön</Button>
      </Stack>
    );
  }
  if (!content) return <Typography>İçerik bulunamadı.</Typography>;

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Box>
          <Chip size="small" label={content.type} sx={{ mb: 1 }} />
          <Typography variant="h5" fontWeight={800}>{content.title}</Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          {heartsPack && (
            <Chip
              color={unlimited ? "success" : heartsPack.hearts <= 2 ? "warning" : "default"}
              label={
                unlimited
                  ? "♥ Sınırsız gün"
                  : `♥ ${heartsPack.hearts}/${heartsPack.maxHearts}`
              }
            />
          )}
          <Button onClick={() => navigate(`/dashboard/units/${unitId}`)}>← Üniteye Dön</Button>
        </Stack>
      </Stack>

      {content.type === "reading" && (
        <ReadingView
          data={content.data}
          heartsPack={heartsPack}
          canPractice={canPractice}
          unlimited={unlimited}
          unitId={unitId}
          contentId={contentId}
          onFinishQuiz={async (r) => {
            await saveProgress(r.score, { quizCorrect: r.correct, quizWrong: r.wrong });
          }}
          onMarkRead={() => saveProgress(100)}
        />
      )}
      {content.type === "listening" && (
        <ListeningView
          data={content.data}
          heartsPack={heartsPack}
          canPractice={canPractice}
          unlimited={unlimited}
          unitId={unitId}
          contentId={contentId}
          onFinishQuiz={async (r) => {
            await saveProgress(r.score, { quizCorrect: r.correct, quizWrong: r.wrong });
          }}
          onMarkListened={() => saveProgress(100)}
        />
      )}
      {content.type === "writing" && (
        <WritingView
          data={content.data}
          onComplete={async (score) => {
            await saveProgress(score, { lessonWriting: true });
          }}
        />
      )}
    </Stack>
  );
}

function ReadingView({
  data,
  heartsPack,
  canPractice,
  unlimited,
  unitId,
  contentId,
  onFinishQuiz,
  onMarkRead,
}) {
  const [phase, setPhase] = useState("read"); // read | quiz
  return (
    <Stack spacing={2}>
      {phase === "read" && (
        <>
          <Paper sx={{ p: 3 }}>
            <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
              {data?.text}
            </Typography>
          </Paper>
          <Alert severity="info" sx={{ fontSize: 13 }}>
            Sorular sırayla gelir — her yanlışta bir ❤️ gider, hatasız bitirirsen fazladan ❤️ kazanabilirsin.
          </Alert>
          {heartsPack && !unlimited && heartsPack.hearts <= 2 && heartsPack.hearts > 0 && (
            <Alert severity="warning">Az kalpin kaldı; dikkatli ilerle.</Alert>
          )}
          <Button
            variant="contained"
            onClick={() => setPhase("quiz")}
            disabled={
              !data?.questions?.length || !canPractice
            }
          >
            {!canPractice ? "Kalp yok — bekle veya yükselt" : "Sorulara başla"}
          </Button>
          {!data?.questions?.length && (
            <Button variant="outlined" onClick={() => onMarkRead()}>
              Okudum, tamamla
            </Button>
          )}
        </>
      )}
      {phase === "quiz" && !canPractice && (
        <Alert severity="error">
          Pratik yapmak için kalbin olmalı. Ana ekranda yenilenme süresini görebilirsin.
          <Box sx={{ mt: 2 }}>
            <Button variant="outlined" onClick={() => setPhase("read")}>Metne dön</Button>
          </Box>
        </Alert>
      )}
      {phase === "quiz" && canPractice && data?.questions?.length > 0 && (
        <LessonQuiz
          rawQuestions={data.questions}
          unitId={unitId}
          contentId={contentId}
          onFinish={onFinishQuiz}
        />
      )}
    </Stack>
  );
}

function ListeningView({
  data,
  heartsPack,
  canPractice,
  unlimited,
  unitId,
  contentId,
  onFinishQuiz,
  onMarkListened,
}) {
  const [phase, setPhase] = useState("listen");
  const [showTranscript, setShowTranscript] = useState(false);

  const audioSrc = data?.audioBase64
    ? data.audioBase64
    : data?.audioUrl
      ? `${API_BASE}${data.audioUrl}`
      : "";

  return (
    <Stack spacing={2}>
      {phase === "listen" && (
        <>
          <Paper sx={{ p: 3 }}>
            {audioSrc ? (
              <audio controls src={audioSrc} style={{ width: "100%" }} />
            ) : data?.audioFiles?.length ? (
              <Stack spacing={1}>
                {data.audioFiles.map((af, i) => (
                  <AudioPiece key={i} af={af} index={i} />
                ))}
              </Stack>
            ) : (
              <Typography color="text.secondary">Ses bulunamadı.</Typography>
            )}
            <Button sx={{ mt: 2 }} onClick={() => setShowTranscript((v) => !v)}>
              {showTranscript ? "Transkripti Gizle" : "Transkripti Göster"}
            </Button>
            {showTranscript && (
              <Typography sx={{ whiteSpace: "pre-wrap", mt: 2 }}>
                {data?.transcript}
              </Typography>
            )}
          </Paper>
          <Alert severity="info" sx={{ fontSize: 13 }}>
            Quiz modunda her yanlış cevapta ❤️ kaybedersin; animasyonları takip et.
          </Alert>
          <Button
            variant="contained"
            onClick={() => setPhase("quiz")}
            disabled={
              !data?.questions?.length || !canPractice
            }
          >
            {!canPractice ? "Kalp yok — bekle veya yükselt" : "Sorulara başla"}
          </Button>
          {!data?.questions?.length && (
            <Button variant="outlined" onClick={() => onMarkListened()}>
              Dinledim, tamamla
            </Button>
          )}
        </>
      )}
      {phase === "quiz" && !canPractice && (
        <Alert severity="error">
          Kalbin yokken devam edemezsin.
          <Box sx={{ mt: 2 }}>
            <Button variant="outlined" onClick={() => setPhase("listen")}>Dinlemeye dön</Button>
          </Box>
        </Alert>
      )}
      {phase === "quiz" && canPractice && data?.questions?.length > 0 && (
        <LessonQuiz
          rawQuestions={data.questions}
          unitId={unitId}
          contentId={contentId}
          onFinish={onFinishQuiz}
        />
      )}
    </Stack>
  );
}

function WritingView({ data, onComplete }) {
  const [response, setResponse] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function analyze() {
    setLoading(true);
    setError("");
    try {
      const result = await apiFetch("/api/proxy/api/v1/writing/analyze", {
        method: "POST",
        body: JSON.stringify({
          task_instruction: data?.taskInstruction || "",
          user_response: response,
          difficulty: data?.generation?.difficulty || "B1",
          target_tense: data?.generation?.target_tense,
          target_vocabulary: data?.generation?.target_vocabulary
            ? String(data.generation.target_vocabulary).split(",").map((s) => s.trim()).filter(Boolean)
            : [],
          target_grammar: data?.generation?.target_grammar
            ? String(data.generation.target_grammar).split(",").map((s) => s.trim()).filter(Boolean)
            : [],
          tips: data?.tips || [],
        }),
      });
      setAnalysis(result);
      const overall = result?.scores?.overall || 0;
      await onComplete(Math.round(overall));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Paper sx={{ p: 3 }}>
        <Typography fontWeight={700}>Görev:</Typography>
        <Typography sx={{ whiteSpace: "pre-wrap", mb: 2 }}>{data?.taskInstruction}</Typography>
        {data?.tips?.length > 0 && (
          <>
            <Typography fontWeight={700}>İpuçları:</Typography>
            {data.tips.map((t, i) => <Typography key={i}>• {t}</Typography>)}
          </>
        )}
        {data?.suggestedWordCount > 0 && (
          <Typography sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}>
            Önerilen kelime: {data.suggestedWordCount}
          </Typography>
        )}
      </Paper>
      <TextField
        label="Yazını yaz..."
        multiline
        minRows={8}
        value={response}
        onChange={(e) => setResponse(e.target.value)}
      />
      <Button variant="contained" onClick={analyze} disabled={!response || loading}>
        {loading ? "Analiz ediliyor..." : "Yazımı Analiz Et"}
      </Button>
      {error && <Alert severity="error">{error}</Alert>}
      {analysis && (
        <Paper sx={{ p: 3 }}>
          <Typography fontWeight={800} sx={{ mb: 1 }}>Sonuçlar</Typography>
          {analysis.scores && (
            <Stack spacing={1} sx={{ mb: 2 }}>
              {Object.entries(analysis.scores).map(([k, v]) => (
                <Box key={k}>
                  <Typography sx={{ fontSize: 13 }}>
                    {k}: {v}
                  </Typography>
                  <LinearProgress variant="determinate" value={Number(v) || 0} />
                </Box>
              ))}
            </Stack>
          )}
          {analysis.strengths?.length > 0 && (
            <>
              <Typography fontWeight={700}>Güçlü yönler</Typography>
              {analysis.strengths.map((s, i) => <Typography key={i}>• {s}</Typography>)}
            </>
          )}
          {analysis.areas_for_improvement?.length > 0 && (
            <>
              <Typography fontWeight={700} sx={{ mt: 1 }}>Geliştirilecek</Typography>
              {analysis.areas_for_improvement.map((s, i) => <Typography key={i}>• {s}</Typography>)}
            </>
          )}
        </Paper>
      )}
    </Stack>
  );
}
