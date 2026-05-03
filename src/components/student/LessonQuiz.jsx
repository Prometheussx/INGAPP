import { useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import RadioGroup from "@mui/material/RadioGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import FavoriteIcon from "@mui/icons-material/Favorite";
import { Link as RouterLink } from "react-router-dom";
import { apiFetch } from "../../lib/api";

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

function normalizeForCompare(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\s.,!?;:'"()-]/g, "")
    .trim();
}

function FillBlankMultiInput({ question, value, onChange, disabled }) {
  const sentence = safe(question.question);
  const blanks = Array.isArray(question.blanks) ? question.blanks : [];
  const wordOptions = Array.isArray(question.word_options)
    ? question.word_options.map(safe)
    : [];

  const parts = useMemo(() => {
    const tokens = String(sentence).split(/(_+\d+_+|_{3,})/g);
    let blankIndex = 0;
    return tokens.map((tok, idx) => {
      if (/_+\d+_+|_{3,}/.test(tok)) {
        const bIdx = blankIndex;
        blankIndex += 1;
        return { type: "blank", key: `b-${idx}`, blankIndex: bIdx };
      }
      return { type: "text", key: `t-${idx}`, text: tok };
    });
  }, [sentence]);

  const blankCount = parts.filter((p) => p.type === "blank").length || blanks.length;

  const selections = useMemo(() => {
    const arr = String(value || "").split("|");
    while (arr.length < blankCount) arr.push("");
    return arr.slice(0, blankCount);
  }, [value, blankCount]);

  function setSel(i, val) {
    const next = [...selections];
    next[i] = val;
    onChange(next.join("|"));
  }

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 2 }}>
      {parts.map((p) =>
        p.type === "text" ? (
          <Typography key={p.key} sx={{ whiteSpace: "pre-wrap" }}>
            {p.text}
          </Typography>
        ) : (
          <select
            key={p.key}
            disabled={disabled}
            value={selections[p.blankIndex] || ""}
            onChange={(e) => setSel(p.blankIndex, e.target.value)}
            style={{
              padding: "4px 8px",
              borderRadius: 8,
              border: "1px solid #94a3b8",
              fontSize: 14,
              fontWeight: 600,
              background: "#fff",
            }}
          >
            <option value="">— seç —</option>
            {wordOptions.map((opt, oi) => (
              <option key={oi} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        )
      )}
    </Box>
  );
}

function VocabAudio({ base64 }) {
  if (!base64) return null;
  const src = base64.startsWith("data:") ? base64 : `data:audio/wav;base64,${base64}`;
  return <audio controls src={src} style={{ width: "100%", marginTop: 4 }} />;
}

function upgradeFillBlankIfNeeded(q) {
  if (!q || typeof q !== "object") return q;
  if (q.kind === "fill_blank_multi") return q;
  const sentence = safe(
    q.sentence_with_blanks ||
      q.sentenceWithBlanks ||
      q.sentence_with_blank ||
      q.sentenceWithBlank ||
      q.question ||
      q.sentence
  );
  const hasBlanks =
    Array.isArray(q.blanks) ||
    Array.isArray(q.correct_words) ||
    /_+\d+_+|_{3,}/.test(sentence);
  if (!hasBlanks) return q;
  const blanks = Array.isArray(q.blanks)
    ? q.blanks.map((b, i) => ({
        number: Number(b?.blank_number || b?.number || i + 1),
        correct: safe(b?.correct_word || b?.word || b?.answer || b?.correct),
      }))
    : Array.isArray(q.correct_words)
      ? q.correct_words.map((w, i) => ({ number: i + 1, correct: safe(w) }))
      : [];
  if (!blanks.length && q.kind === "fill_blank" && q.answer) {
    blanks.push({ number: 1, correct: safe(q.answer) });
  }
  if (!blanks.length) return q;
  const correctWords = Array.isArray(q.correct_words)
    ? q.correct_words.map(safe)
    : blanks.map((b) => b.correct);
  const wordOptions = Array.isArray(q.word_options)
    ? q.word_options.map(safe)
    : Array.isArray(q.options)
      ? q.options.map(safe)
      : [];
  return {
    ...q,
    kind: "fill_blank_multi",
    question: sentence,
    blanks,
    word_options: wordOptions,
    correct_words: correctWords,
    answer: correctWords.join(" / "),
    original: safe(q.original_sentence || q.complete_sentence || q.original),
  };
}

function answerToString(question, raw) {
  if (!question) return "";
  if (question.kind === "fill_blank_multi") {
    return String(raw || "").split("|").join(" / ");
  }
  return String(raw || "");
}

function hasAnswer(question, raw) {
  if (!question) return false;
  if (question.kind === "fill_blank_multi") {
    const blanks = Array.isArray(question.blanks)
      ? question.blanks.length
      : (question.correct_words || []).length || 1;
    const picks = String(raw || "").split("|");
    return picks.slice(0, blanks).every((x) => x && String(x).trim());
  }
  return Boolean(String(raw || "").trim());
}

function isQuestionCorrect(question, raw) {
  if (!question) return false;
  if (question.kind === "fill_blank_multi") {
    const parts = String(raw || "").split("|");
    const correct = question.correct_words || (question.blanks || []).map((b) => b.correct);
    if (!correct.length) return false;
    if (parts.length !== correct.length) return false;
    return parts.every(
      (p, i) => normalizeForCompare(p) === normalizeForCompare(correct[i])
    );
  }
  return (
    normalizeForCompare(answerToString(question, raw)) === normalizeForCompare(question.answer)
  );
}

export default function LessonQuiz({ rawQuestions, unitId, contentId, onFinish }) {
  const questions = useMemo(
    () =>
      (rawQuestions || []).filter((q) => q && q.kind !== "sentence_builder").map(upgradeFillBlankIfNeeded),
    [rawQuestions]
  );
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [pulse, setPulse] = useState(null);
  const [resolved, setResolved] = useState(false);
  const [finishedUi, setFinishedUi] = useState(false);

  const tally = useRef({ c: 0, w: 0 });

  useEffect(() => {
    tally.current = { c: 0, w: 0 };
    setIdx(0);
    setAnswer("");
    setResolved(false);
    setFinishedUi(false);
    setBlocked(false);
  }, [rawQuestions, unitId, contentId]);

  const q = questions[idx];

  async function handleReveal() {
    if (!q || blocked || resolved || finishedUi) return;
    if (!hasAnswer(q, answer)) return;

    const ok = isQuestionCorrect(q, answer);
    if (ok) tally.current.c += 1;
    else tally.current.w += 1;

    setResolved(true);

    let hardStop = false;

    if (!ok) {
      setPulse({ kind: "hurt", subtitle: "Kalp eksildi" });
      try {
        await apiFetch("/api/progress/question-result", {
          method: "POST",
          body: JSON.stringify({ unitId, contentId, correct: false }),
        });
      } catch {
        hardStop = true;
        setBlocked(true);
      }
    } else {
      setPulse({ kind: "fine", subtitle: "Harikasın!" });
    }

    window.setTimeout(() => {
      setPulse(null);

      window.setTimeout(async () => {
        if (hardStop) return;

        if (idx + 1 >= questions.length) {
          const { c, w } = tally.current;
          const score = Math.round((c / questions.length) * 100);
          try {
            await onFinish({ score, correct: c, wrong: w });
          } catch {
            /* ignore persist errors ui still shows summary */
          }
          setFinishedUi(true);
          return;
        }

        setIdx((i) => i + 1);
        setAnswer("");
        setResolved(false);
      }, 420);
    }, 620);
  }

  if (blocked) {
    return (
      <Paper sx={{ p: 4, borderRadius: 4, textAlign: "center" }}>
        <Typography variant="h6" fontWeight={800} gutterBottom>Kalp bitti 💔</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Tekrar dönmek için kalbinin yenilenmesini bekle ya da mağazadan demo joker kullan.
        </Typography>
        <Button variant="contained" component={RouterLink} to="/dashboard/shop">
          Mağaza
        </Button>
      </Paper>
    );
  }

  if (finishedUi && questions.length) {
    const { c, w } = tally.current;
    const score = Math.round((c / questions.length) * 100);
    return (
      <Paper sx={{ p: 4, borderRadius: 4, textAlign: "center" }}>
        <Typography variant="h5" fontWeight={900}>Harika iş!</Typography>
        <Typography sx={{ mt: 1 }}>Doğru: {c} • Yanlış: {w}</Typography>
        <Typography sx={{ mt: 1, fontSize: 22, fontWeight: 900, color: "primary.main" }}>
          Skorun: {score} / 100
        </Typography>
      </Paper>
    );
  }

  if (!questions.length || !q) {
    return (
      <Typography color="text.secondary">
        Bu içerik için uygun soru bulunamadı (sıra ile cümle soruları uygulanmıyor).
      </Typography>
    );
  }

  const opts = Array.isArray(q.options) ? q.options.map(safe).filter(Boolean) : [];

  const canCheck = !resolved && hasAnswer(q, answer);

  return (
    <Box sx={{ position: "relative" }}>
      {pulse && (
        <Box
          sx={{
            position: "fixed",
            top: 120,
            left: "50%",
            transform: "translateX(-50%) rotate(-2deg) scale(1.05)",
            zIndex: 2000,
            bgcolor: pulse.kind === "hurt" ? "#fff1f2" : "#ecfdf5",
            borderRadius: 4,
            px: 5,
            py: 2.5,
            boxShadow: "0 24px 50px rgba(15,23,42,0.18)",
            border: pulse.kind === "hurt" ? "2px solid #fda4af" : "2px solid #34d399",
          }}
        >
          <Typography sx={{ fontWeight: 900, fontSize: 24 }}>
            {pulse.kind === "hurt" ? "💔 Oops!" : "✅ Süper!"}
          </Typography>
          <Typography>{pulse.subtitle}</Typography>
        </Box>
      )}

      <Typography sx={{ fontSize: 13, mb: 1 }}>Soru {idx + 1} / {questions.length}</Typography>
      <LinearProgress
        variant="determinate"
        value={(idx / Math.max(questions.length, 1)) * 100}
        sx={{ height: 8, borderRadius: 999, mb: 2 }}
      />

      <Paper sx={{ p: 2.5, borderRadius: 3 }}>
        {q.kind === "vocab" ? (
          <Box sx={{ mb: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography fontWeight={800} sx={{ fontSize: 20 }}>
                {safe(q.word) || safe(q.question)}
              </Typography>
              {safe(q.audio_base64) && <VolumeUpIcon fontSize="small" />}
            </Stack>
            <VocabAudio base64={safe(q.audio_base64)} />
          </Box>
        ) : (
          <Typography fontWeight={700} sx={{ mb: 1 }}>
            {safe(q.question)}
          </Typography>
        )}

        {q.kind === "fill_blank_multi" ? (
          <FillBlankMultiInput question={q} value={answer} onChange={setAnswer} disabled={resolved} />
        ) : opts.length > 0 ? (
          <RadioGroup value={answer} onChange={(e) => setAnswer(e.target.value)}>
            {opts.map((opt, oi) => (
              <FormControlLabel key={oi} value={opt} control={<Radio disabled={resolved} />} label={opt} />
            ))}
          </RadioGroup>
        ) : (
          <TextField
            fullWidth
            placeholder="Cevabını yaz..."
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={resolved}
          />
        )}

        {resolved && (
          <Chip
            sx={{ mt: 2 }}
            label={
              isQuestionCorrect(q, answer)
                ? "Doğru sayıldı"
                : `Doğrusu: ${safe(q.answer)}`
            }
            color={isQuestionCorrect(q, answer) ? "success" : "error"}
          />
        )}
      </Paper>

      <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
        <Button
          variant="contained"
          size="large"
          endIcon={<FavoriteIcon />}
          onClick={handleReveal}
          disabled={blocked || resolved || finishedUi || !canCheck}
        >
          Kontrol et
        </Button>
      </Stack>
    </Box>
  );
}
