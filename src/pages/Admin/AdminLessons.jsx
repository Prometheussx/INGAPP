import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import CircularProgress from "@mui/material/CircularProgress";
import Chip from "@mui/material/Chip";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { apiFetch } from "../../lib/api";

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];
const READING_LENGTHS = ["short", "medium", "long", "very_long"];
const READING_TYPES = [
  "article",
  "story",
  "email",
  "letter",
  "essay",
  "dialogue",
  "description",
  "instructions",
  "review",
  "report",
];
const WRITING_STYLES = [
  "formal",
  "informal",
  "neutral",
  "academic",
  "conversational",
  "professional",
];
const TENSES = ["past", "present", "future", "mixed", "narrative"];
const LISTENING_LENGTHS = ["short", "medium", "long"];
const GENDERS = ["male", "female"];

function csvToArray(value) {
  return (value || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function asString(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    if (typeof value.text === "string") return value.text;
    if (typeof value.option === "string") return value.option;
    if (typeof value.answer === "string") return value.answer;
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

function extractQuestionArray(result) {
  if (!result) return [];
  if (Array.isArray(result)) return result;
  const candidates = [
    result.questions,
    result.sentences,
    result.items,
    result.data,
    result.results,
    result.exercises,
    result.builder_questions,
    result.sentence_builder_questions,
    result.fill_blank_questions,
    result.mc_questions,
    result.vocab_questions,
  ];
  for (const c of candidates) {
    if (Array.isArray(c) && c.length) return c;
  }
  return [];
}

function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options.map((o) => asString(o)).filter((s) => s !== "");
}

function pickFirstString(...candidates) {
  for (const c of candidates) {
    if (c === null || c === undefined) continue;
    const s = typeof c === "string" ? c : asString(c);
    if (s && s.trim()) return s;
  }
  return "";
}

function normalizeFillBlankQuestion(q) {
  if (!q || typeof q !== "object") return null;
  const sentence = pickFirstString(
    q.sentence_with_blanks,
    q.sentenceWithBlanks,
    q.sentence_with_blank,
    q.sentenceWithBlank,
    q.question,
    q.sentence,
    q.text,
    q.prompt
  );
  const blanksRaw = Array.isArray(q.blanks)
    ? q.blanks
    : Array.isArray(q.blank_list)
      ? q.blank_list
      : [];
  let blanks = blanksRaw.map((b, i) => ({
    number: Number(b?.blank_number || b?.number || i + 1),
    correct: asString(b?.correct_word || b?.word || b?.answer || b?.correct),
    position: Number(b?.position_in_sentence || b?.position || 0),
  }));

  const wordOptions = Array.isArray(q.word_options)
    ? q.word_options.map(asString)
    : Array.isArray(q.options)
      ? q.options.map(asString)
      : Array.isArray(q.choices)
        ? q.choices.map(asString)
        : [];

  let correctWords = Array.isArray(q.correct_words)
    ? q.correct_words.map(asString)
    : Array.isArray(q.correct_answers)
      ? q.correct_answers.map(asString)
      : Array.isArray(q.answers)
        ? q.answers.map(asString)
        : [];

  if (!correctWords.length && blanks.length) {
    correctWords = blanks.map((b) => b.correct).filter(Boolean);
  }
  if (!blanks.length && correctWords.length) {
    blanks = correctWords.map((w, i) => ({ number: i + 1, correct: w, position: 0 }));
  }

  if (!sentence || correctWords.length === 0) return null;

  return {
    kind: "fill_blank_multi",
    question: sentence,
    original: pickFirstString(q.original_sentence, q.complete_sentence, q.full_sentence),
    blanks,
    word_options: wordOptions,
    correct_words: correctWords,
    answer: correctWords.join(" / "),
    explanation: pickFirstString(q.explanation, q.rationale, q.reason, q.note),
    options: [],
  };
}

function normalizeMcQuestion(q) {
  if (!q || typeof q !== "object") {
    return { kind: "mc", question: asString(q), options: [], answer: "", explanation: "" };
  }
  const opts = normalizeOptions(
    q.options || q.choices || q.answers || q.alternatives || q.word_options
  );
  let answer = pickFirstString(
    q.answer,
    q.correct_answer,
    q.correct_option,
    q.correct,
    q.correct_choice,
    q.solution,
    q.right_answer
  );
  if (/^[A-D]$/i.test(answer) && opts.length) {
    const idx = answer.toUpperCase().charCodeAt(0) - 65;
    if (opts[idx]) answer = opts[idx];
  }
  const question = pickFirstString(
    q.question,
    q.question_text,
    q.questionText,
    q.text,
    q.prompt,
    q.stem,
    q.body,
    q.content,
    q.title,
    q.sentence,
    q.sentence_with_blank,
    q.sentenceWithBlank,
    q.sentence_with_blanks,
    q.sentenceWithBlanks,
    q.original_sentence,
    q.blank_sentence,
    q.english_word,
    q.englishWord,
    q.word,
    q.statement,
    q.query,
    q.q
  );
  return {
    kind: "mc",
    question: question || `(soru metni yok — ham veri: ${JSON.stringify(q).slice(0, 200)})`,
    options: opts,
    answer,
    explanation: pickFirstString(q.explanation, q.rationale, q.reason, q.note),
  };
}

function emptyData(type) {
  const base = { questions: [] };
  if (type === "reading") {
    return {
      ...base,
      text: "",
      generation: {
        concept: "",
        difficulty: "B1",
        length: "medium",
        content_type: "article",
        writing_style: "neutral",
        tense_preference: "mixed",
        required_words: "",
      },
      questionGen: {
        question_count: 5,
        keywords: "",
        additional_instructions: "",
      },
    };
  }
  if (type === "listening") {
    return {
      ...base,
      audioBase64: "",
      audioUrl: "",
      transcript: "",
      dialogue: [],
      audioFiles: [],
      generation: {
        character1: "Alice",
        character2: "Bob",
        difficulty: "B1",
        gender1: "female",
        gender2: "male",
        length: "medium",
        topic: "",
        target_grammar: "",
        target_vocabulary: "",
        with_audio: false,
      },
      questionGen: {
        question_count: 5,
        speaker: "Alice",
        additional_details: "",
      },
    };
  }
  if (type === "writing") {
    return {
      ...base,
      taskInstruction: "",
      tips: [],
      suggestedWordCount: 0,
      generation: {
        topic: "",
        writing_type: "essay",
        difficulty: "B1",
        target_tense: "present",
        target_vocabulary: "",
        target_grammar: "",
        additional_details: "",
      },
    };
  }
  return { ...base, text: "" };
}

export default function AdminLessons() {
  const [units, setUnits] = useState([]);
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [contents, setContents] = useState([]);
  const [unitForm, setUnitForm] = useState({ title: "", description: "", order: 1, published: false, level: "B1" });

  const [contentType, setContentType] = useState("reading");
  const [contentTitle, setContentTitle] = useState("");
  const [contentOrder, setContentOrder] = useState(1);
  const [data, setData] = useState(emptyData("reading"));

  const [busy, setBusy] = useState({ key: null, msg: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function loadUnits() {
    const res = await apiFetch("/api/units");
    setUnits(res);
    if (!selectedUnitId && res[0]) setSelectedUnitId(res[0]._id);
  }

  async function loadContents(unitId = selectedUnitId) {
    if (!unitId) return;
    const res = await apiFetch(`/api/units/${unitId}/contents`);
    setContents(res);
  }

  useEffect(() => {
    loadUnits();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (selectedUnitId) loadContents(selectedUnitId);
  }, [selectedUnitId]); // eslint-disable-line react-hooks/exhaustive-deps

  function changeType(newType) {
    setContentType(newType);
    setData(emptyData(newType));
  }

  function patchData(patch) {
    setData((prev) => ({ ...prev, ...patch }));
  }

  function patchGen(patch) {
    setData((prev) => ({ ...prev, generation: { ...prev.generation, ...patch } }));
  }

  function patchQGen(patch) {
    setData((prev) => ({ ...prev, questionGen: { ...prev.questionGen, ...patch } }));
  }

  async function callProxy(endpoint, payload, key, msg) {
    setBusy({ key, msg });
    setError("");
    setInfo("");
    try {
      const result = await apiFetch(`/api/proxy/${endpoint}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      // eslint-disable-next-line no-console
      console.log(`[proxy] ${endpoint} →`, result);
      return result;
    } catch (err) {
      setError(err.message || "Üretim başarısız.");
      return null;
    } finally {
      setBusy({ key: null, msg: "" });
    }
  }

  // ---- Reading actions ----
  async function generateReadingText() {
    const g = data.generation;
    const result = await callProxy(
      "api/v1/reading/generate-text",
      {
        concept: g.concept,
        difficulty: g.difficulty,
        length: g.length,
        content_type: g.content_type,
        writing_style: g.writing_style,
        tense_preference: g.tense_preference,
        required_words: csvToArray(g.required_words),
      },
      "reading-text",
      "Reading metni üretiliyor..."
    );
    if (!result) return;
    patchData({ text: result.text || "" });
    if (!contentTitle && result.title) setContentTitle(result.title);
    setInfo(`Reading üretildi (${result.word_count || "?"} kelime).`);
  }

  async function generateReadingMC() {
    const result = await callProxy(
      "api/v1/reading/generate-questions",
      {
        reading_text: data.text,
        difficulty: data.generation.difficulty,
        question_count: Number(data.questionGen.question_count) || 5,
        keywords: csvToArray(data.questionGen.keywords),
        additional_instructions: data.questionGen.additional_instructions,
      },
      "reading-mc",
      "Çoktan seçmeli sorular üretiliyor..."
    );
    if (!result) return;
    const newOnes = extractQuestionArray(result).map(normalizeMcQuestion);
    setData((prev) => ({ ...prev, questions: [...prev.questions, ...newOnes] }));
  }

  async function generateReadingFillBlank() {
    const result = await callProxy(
      "api/v1/reading/generate-fill-blank",
      {
        reading_text: data.text,
        difficulty: data.generation.difficulty,
        question_count: Number(data.questionGen.question_count) || 5,
      },
      "reading-fb",
      "Boşluk doldurma üretiliyor..."
    );
    if (!result) return;
    const newOnes = extractQuestionArray(result)
      .map((q) => normalizeFillBlankQuestion(q) || { ...normalizeMcQuestion({
        ...q,
        question: q.question || q.sentence,
        options: q.options || q.word_options || q.choices,
      }), kind: "fill_blank" });
    setData((prev) => ({ ...prev, questions: [...prev.questions, ...newOnes] }));
  }

  async function generateReadingSentenceBuilder() {
    const result = await callProxy(
      "api/v1/reading/generate-sentence-builder",
      {
        reading_text: data.text,
        difficulty: data.generation.difficulty,
        question_count: Number(data.questionGen.question_count) || 5,
      },
      "reading-sb",
      "Cümle kurma soruları üretiliyor..."
    );
    if (!result) return;
    const newOnes = extractQuestionArray(result).map((q) => {
      const scrambled = Array.isArray(q.scrambled_words) ? q.scrambled_words.map(asString) : [];
      const wordOrderRaw = q.word_order || q.wordOrder || q.order;
      const wordOrder = Array.isArray(wordOrderRaw) ? wordOrderRaw.map((n) => Number(n)) : [];
      return {
        kind: "sentence_builder",
        question: "Cümleyi sıraya koyun:",
        scrambled,
        wordOrder,
        answer: asString(q.correct_sentence || q.original_sentence),
        hint: asString(q.hint),
        options: [],
        explanation: "",
      };
    });
    setData((prev) => ({ ...prev, questions: [...prev.questions, ...newOnes] }));
  }

  // ---- Listening actions ----
  async function generateConversation() {
    const g = data.generation;
    const endpoint = g.with_audio
      ? "api/v1/listening/generate-conversation-with-audio"
      : "api/v1/listening/generate-conversation";
    const result = await callProxy(
      endpoint,
      {
        character1: g.character1,
        character2: g.character2,
        difficulty: g.difficulty,
        gender1: g.gender1,
        gender2: g.gender2,
        length: g.length,
        topic: g.topic,
        target_grammar: csvToArray(g.target_grammar),
        target_vocabulary: csvToArray(g.target_vocabulary),
      },
      "listening-conv",
      "Diyalog üretiliyor..."
    );
    if (!result) return;
    const dialogue = result.dialogue || [];
    const transcript = dialogue.map((d) => `${d.speaker}: ${d.text}`).join("\n");
    patchData({
      dialogue,
      transcript,
      audioFiles: result.audio_files || [],
    });
    setInfo(`${dialogue.length} replikli diyalog üretildi.`);
  }

  function listeningPayload(extra = {}) {
    return {
      dialogue_excerpt: data.transcript,
      speaker: data.questionGen.speaker,
      difficulty: data.generation.difficulty,
      question_count: Number(data.questionGen.question_count) || 5,
      additional_details: data.questionGen.additional_details,
      ...extra,
    };
  }

  async function generateListeningMC() {
    const result = await callProxy(
      "api/v1/listening/generate-mc-questions",
      listeningPayload(),
      "listening-mc",
      "Listening MC soruları üretiliyor..."
    );
    if (!result) return;
    const newOnes = extractQuestionArray(result).map(normalizeMcQuestion);
    setData((prev) => ({ ...prev, questions: [...prev.questions, ...newOnes] }));
  }

  async function generateListeningFillBlank() {
    const result = await callProxy(
      "api/v1/listening/generate-fill-blank",
      listeningPayload(),
      "listening-fb",
      "Listening boşluk doldurma üretiliyor..."
    );
    if (!result) return;
    const newOnes = extractQuestionArray(result).map(
      (q) =>
        normalizeFillBlankQuestion(q) || {
          ...normalizeMcQuestion({
            ...q,
            options: q.options || q.word_options || q.choices,
          }),
          kind: "fill_blank",
        }
    );
    setData((prev) => ({ ...prev, questions: [...prev.questions, ...newOnes] }));
  }


  async function generateListeningVocab() {
    const result = await callProxy(
      "api/v1/listening/generate-vocab-quiz",
      {
        dialogue_excerpt: data.transcript,
        speaker: data.questionGen.speaker,
        difficulty: data.generation.difficulty,
        question_count: Number(data.questionGen.question_count) || 5,
        generate_audio: true,
      },
      "listening-vocab",
      "Vocabulary quiz üretiliyor..."
    );
    if (!result) return;
    const newOnes = extractQuestionArray(result).map((q) => {
      const base = normalizeMcQuestion(q);
      const word = asString(q.english_word || q.englishWord || q.word);
      return {
        ...base,
        kind: "vocab",
        word,
        question: word ? `"${word}" kelimesinin anlamı nedir?` : base.question,
        ipa: asString(q.phonetic_ipa || q.phonetic || q.ipa),
        audio_base64: asString(q.audio_base64 || q.audioBase64 || q.audio || q.audio_data),
        example_sentence: asString(q.example_sentence),
      };
    });
    setData((prev) => ({ ...prev, questions: [...prev.questions, ...newOnes] }));
  }

  // ---- Writing actions ----
  async function generateWritingTask() {
    const g = data.generation;
    const result = await callProxy(
      "api/v1/writing/generate-task",
      {
        topic: g.topic,
        writing_type: g.writing_type,
        difficulty: g.difficulty,
        target_tense: g.target_tense,
        target_vocabulary: csvToArray(g.target_vocabulary),
        target_grammar: csvToArray(g.target_grammar),
        additional_details: g.additional_details,
      },
      "writing-task",
      "Writing görevi üretiliyor..."
    );
    if (!result) return;
    patchData({
      taskInstruction: result.task_instruction || result.task?.task_instruction || "",
      tips: result.tips || result.task?.tips || [],
      suggestedWordCount: result.suggested_word_count || result.task?.suggested_word_count || 0,
    });
  }

  // ---- File upload ----
  function onAudioFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => patchData({ audioBase64: String(reader.result || "") });
    reader.readAsDataURL(file);
  }

  // ---- Save ----
  async function saveContent() {
    setError("");
    if (!selectedUnitId) {
      setError("Önce bir ünite seç.");
      return;
    }
    if (!contentTitle.trim()) {
      setError("İçerik başlığı zorunlu.");
      return;
    }
    try {
      await apiFetch(`/api/units/${selectedUnitId}/contents`, {
        method: "POST",
        body: JSON.stringify({
          type: contentType,
          title: contentTitle,
          order: Number(contentOrder) || 1,
          data,
        }),
      });
      setInfo("İçerik kaydedildi.");
      setContentTitle("");
      setData(emptyData(contentType));
      await loadContents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteContent(contentId) {
    await apiFetch(`/api/units/${selectedUnitId}/contents/${contentId}`, { method: "DELETE" });
    await loadContents();
  }

  async function createUnit() {
    setError("");
    if (!unitForm.title.trim()) {
      setError("Ünite başlığı zorunlu.");
      return;
    }
    await apiFetch("/api/units", { method: "POST", body: JSON.stringify(unitForm) });
    setUnitForm({ title: "", description: "", order: 1, published: false, level: "B1" });
    await loadUnits();
  }

  async function togglePublish(unit) {
    await apiFetch(`/api/units/${unit._id}`, {
      method: "PUT",
      body: JSON.stringify({ ...unit, published: !unit.published }),
    });
    await loadUnits();
  }

  async function deleteUnit(unit) {
    if (!confirm(`"${unit.title}" silinecek, emin misin?`)) return;
    await apiFetch(`/api/units/${unit._id}`, { method: "DELETE" });
    if (selectedUnitId === unit._id) setSelectedUnitId("");
    await loadUnits();
  }

  async function updateUnitLevel(id, level) {
    await apiFetch(`/api/units/${id}`, { method: "PUT", body: JSON.stringify({ level }) });
    await loadUnits();
  }

  function removeQuestion(idx) {
    setData((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== idx),
    }));
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" fontWeight={800}>
        Ünite ve İçerik Yönetimi
      </Typography>

      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
      {info && <Alert severity="success" onClose={() => setInfo("")}>{info}</Alert>}

      {/* Üniteler */}
      <Paper sx={{ p: 3 }}>
        <Typography fontWeight={800} sx={{ mb: 2 }}>Üniteler</Typography>
        <Stack spacing={1.5} sx={{ mb: 2 }}>
          <TextField
            label="Yeni ünite başlığı"
            value={unitForm.title}
            onChange={(e) => setUnitForm((p) => ({ ...p, title: e.target.value }))}
          />
          <TextField
            label="Açıklama"
            value={unitForm.description}
            onChange={(e) => setUnitForm((p) => ({ ...p, description: e.target.value }))}
          />
          <TextField
            select
            label="Seviye (CEFR)"
            value={unitForm.level}
            onChange={(e) => setUnitForm((p) => ({ ...p, level: e.target.value }))}
            sx={{ maxWidth: 200 }}
          >
            {CEFR.map((x) => (
              <MenuItem key={x} value={x}>{x}</MenuItem>
            ))}
          </TextField>
          <Stack direction="row" spacing={2}>
            <TextField
              type="number"
              label="Sıra"
              value={unitForm.order}
              onChange={(e) => setUnitForm((p) => ({ ...p, order: Number(e.target.value) }))}
              sx={{ width: 120 }}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={unitForm.published}
                  onChange={(e) => setUnitForm((p) => ({ ...p, published: e.target.checked }))}
                />
              }
              label="Yayınla"
            />
            <Button variant="contained" startIcon={<AddIcon />} onClick={createUnit}>
              Ünite Ekle
            </Button>
          </Stack>
        </Stack>
        <Divider sx={{ my: 2 }} />
        <Stack spacing={1}>
          {units.map((u) => (
            <Stack
              key={u._id}
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{
                p: 1.5,
                borderRadius: 2,
                border: "1px solid #eee",
                bgcolor: selectedUnitId === u._id ? "#f5f3ff" : "transparent",
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Typography sx={{ width: 24, fontWeight: 700 }}>{u.order}</Typography>
                <Box>
                  <Typography fontWeight={700}>{u.title}</Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                    {u.contentCount} içerik • Seviye {(u.level || "B1")}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1}>
                <TextField
                  select
                  size="small"
                  value={u.level || "B1"}
                  onChange={(e) => updateUnitLevel(u._id, e.target.value)}
                  sx={{ width: 88 }}
                >
                  {CEFR.map((x) => (
                    <MenuItem key={x} value={x}>{x}</MenuItem>
                  ))}
                </TextField>
                <Chip
                  size="small"
                  color={u.published ? "success" : "default"}
                  label={u.published ? "Yayında" : "Gizli"}
                />
                <Button size="small" onClick={() => setSelectedUnitId(u._id)}>
                  Seç
                </Button>
                <Button size="small" onClick={() => togglePublish(u)}>
                  {u.published ? "Gizle" : "Yayınla"}
                </Button>
                <IconButton size="small" onClick={() => deleteUnit(u)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Stack>
          ))}
          {!units.length && <Typography color="text.secondary">Henüz ünite yok.</Typography>}
        </Stack>
      </Paper>

      {/* İçerik üretimi */}
      {selectedUnitId && (
        <Paper sx={{ p: 3 }}>
          <Typography fontWeight={800} sx={{ mb: 2 }}>
            İçerik Üret & Kaydet
          </Typography>
          <Tabs
            value={contentType}
            onChange={(_, v) => changeType(v)}
            sx={{ mb: 2, borderBottom: "1px solid #eee" }}
          >
            <Tab value="reading" label="Reading" />
            <Tab value="listening" label="Listening" />
            <Tab value="writing" label="Writing" />
          </Tabs>

          <Stack spacing={2}>
            <Stack direction="row" spacing={2}>
              <TextField
                fullWidth
                label="İçerik başlığı"
                value={contentTitle}
                onChange={(e) => setContentTitle(e.target.value)}
              />
              <TextField
                type="number"
                label="Sıra"
                value={contentOrder}
                onChange={(e) => setContentOrder(Number(e.target.value))}
                sx={{ width: 120 }}
              />
            </Stack>

            {/* Reading */}
            {contentType === "reading" && (
              <ReadingForm
                data={data}
                patchGen={patchGen}
                patchQGen={patchQGen}
                patchData={patchData}
                generateText={generateReadingText}
                generateMC={generateReadingMC}
                generateFB={generateReadingFillBlank}
                generateSB={generateReadingSentenceBuilder}
                busy={busy}
              />
            )}

            {/* Listening */}
            {contentType === "listening" && (
              <ListeningForm
                data={data}
                patchGen={patchGen}
                patchQGen={patchQGen}
                patchData={patchData}
                onAudioFile={onAudioFile}
                generateConv={generateConversation}
                generateMC={generateListeningMC}
                generateFB={generateListeningFillBlank}
                generateVocab={generateListeningVocab}
                busy={busy}
              />
            )}

            {/* Writing */}
            {contentType === "writing" && (
              <WritingForm data={data} patchGen={patchGen} generateTask={generateWritingTask} busy={busy} />
            )}

            {/* Soru listesi (reading/listening) */}
            {["reading", "listening"].includes(contentType) && (
              <Box>
                <Typography fontWeight={700} sx={{ mb: 1 }}>
                  Sorular ({data.questions?.length || 0})
                </Typography>
                <Stack spacing={1}>
                  {(data.questions || []).map((q, i) => {
                    const opts = Array.isArray(q.options) ? q.options.map(asString) : [];
                    const scrambled = Array.isArray(q.scrambled) ? q.scrambled.map(asString) : [];
                    const answerStr = asString(q.answer);
                    const audioRaw = asString(q.audio_base64);
                    const audioSrc = audioRaw
                      ? audioRaw.startsWith("data:")
                        ? audioRaw
                        : `data:audio/wav;base64,${audioRaw}`
                      : "";
                    return (
                      <Paper key={i} sx={{ p: 1.5, bgcolor: "#fafafa" }}>
                        <Stack direction="row" justifyContent="space-between">
                          <Box sx={{ flex: 1 }}>
                            <Chip size="small" label={asString(q.kind) || "mc"} sx={{ mb: 0.5 }} />
                            {q.kind === "vocab" && asString(q.word) ? (
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Typography fontWeight={800}>{asString(q.word)}</Typography>
                                {asString(q.ipa) && (
                                  <Typography sx={{ color: "text.secondary" }}>
                                    [{asString(q.ipa)}]
                                  </Typography>
                                )}
                              </Stack>
                            ) : (
                              <Typography>{asString(q.question)}</Typography>
                            )}
                            {q.kind === "fill_blank_multi" && (
                              <Box sx={{ mt: 0.5 }}>
                                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                                  Doğru cevaplar: <b>{(q.correct_words || []).join(", ")}</b>
                                </Typography>
                                {Array.isArray(q.word_options) && q.word_options.length > 0 && (
                                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                                    Şıklar: {q.word_options.join(", ")}
                                  </Typography>
                                )}
                              </Box>
                            )}
                            {audioSrc && (
                              <audio
                                controls
                                src={audioSrc}
                                style={{ width: "100%", marginTop: 6 }}
                              />
                            )}
                            {opts.length > 0 && (
                              <Box sx={{ pl: 2, fontSize: 13 }}>
                                {opts.map((o, oi) => (
                                  <div key={oi}>
                                    {o} {o === answerStr ? "✓" : ""}
                                  </div>
                                ))}
                              </Box>
                            )}
                            {scrambled.length > 0 && (
                              <Typography sx={{ fontSize: 13 }}>
                                Karışık: {scrambled.join(" / ")} → {answerStr}
                              </Typography>
                            )}
                            {answerStr && opts.length === 0 && scrambled.length === 0 && (
                              <Typography sx={{ fontSize: 13 }}>Cevap: {answerStr}</Typography>
                            )}
                            {asString(q.explanation) && (
                              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                                {asString(q.explanation)}
                              </Typography>
                            )}
                          </Box>
                          <IconButton size="small" onClick={() => removeQuestion(i)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              </Box>
            )}

            {busy.key && (
              <Stack direction="row" spacing={1} alignItems="center">
                <CircularProgress size={18} />
                <Typography>{busy.msg}</Typography>
              </Stack>
            )}

            <Button variant="contained" onClick={saveContent}>
              İçeriği Kaydet
            </Button>
          </Stack>
        </Paper>
      )}

      {/* Mevcut içerikler */}
      {selectedUnitId && (
        <Paper sx={{ p: 3 }}>
          <Typography fontWeight={800} sx={{ mb: 2 }}>
            Bu Ünitedeki İçerikler ({contents.length})
          </Typography>
          <Stack spacing={1}>
            {contents.map((c) => (
              <Stack
                key={c._id}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ p: 1.5, border: "1px solid #eee", borderRadius: 2 }}
              >
                <Stack direction="row" spacing={2} alignItems="center">
                  <Chip size="small" label={c.type} />
                  <Typography fontWeight={600}>{c.title}</Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                    sıra {c.order}
                  </Typography>
                </Stack>
                <IconButton size="small" onClick={() => deleteContent(c._id)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            ))}
            {!contents.length && <Typography color="text.secondary">Bu ünitede içerik yok.</Typography>}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

function SectionTitle({ icon, children }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      {icon || <AutoAwesomeIcon fontSize="small" />}
      <Typography fontWeight={700}>{children}</Typography>
    </Stack>
  );
}

function ReadingForm({ data, patchGen, patchQGen, patchData, generateText, generateMC, generateFB, generateSB, busy }) {
  const g = data.generation;
  const q = data.questionGen;
  return (
    <Stack spacing={2}>
      <SectionTitle>1) Reading Metni Üret</SectionTitle>
      <TextField label="Konu / Concept" value={g.concept} onChange={(e) => patchGen({ concept: e.target.value })} />
      <Stack direction="row" spacing={2}>
        <TextField select label="CEFR" value={g.difficulty} onChange={(e) => patchGen({ difficulty: e.target.value })} sx={{ width: 120 }}>
          {CEFR.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField select label="Uzunluk" value={g.length} onChange={(e) => patchGen({ length: e.target.value })} sx={{ width: 160 }}>
          {READING_LENGTHS.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField select label="Tip" value={g.content_type} onChange={(e) => patchGen({ content_type: e.target.value })} sx={{ width: 160 }}>
          {READING_TYPES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField select label="Stil" value={g.writing_style} onChange={(e) => patchGen({ writing_style: e.target.value })} sx={{ width: 180 }}>
          {WRITING_STYLES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField select label="Tense" value={g.tense_preference} onChange={(e) => patchGen({ tense_preference: e.target.value })} sx={{ width: 160 }}>
          {TENSES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
      </Stack>
      <TextField
        label="Geçmesi gereken kelimeler (virgülle)"
        value={g.required_words}
        onChange={(e) => patchGen({ required_words: e.target.value })}
      />
      <Button variant="outlined" onClick={generateText} disabled={busy.key === "reading-text"}>
        Metni Üret
      </Button>
      <TextField
        label="Reading Metni"
        multiline
        minRows={6}
        value={data.text}
        onChange={(e) => patchData({ text: e.target.value })}
      />

      <Divider />
      <SectionTitle>2) Sorular Üret</SectionTitle>
      <Stack direction="row" spacing={2}>
        <TextField
          type="number"
          label="Soru sayısı"
          value={q.question_count}
          onChange={(e) => patchQGen({ question_count: e.target.value })}
          sx={{ width: 140 }}
        />
        <TextField
          label="Anahtar kelimeler (virgülle)"
          value={q.keywords}
          onChange={(e) => patchQGen({ keywords: e.target.value })}
          fullWidth
        />
      </Stack>
      <TextField
        label="Ek talimat"
        value={q.additional_instructions}
        onChange={(e) => patchQGen({ additional_instructions: e.target.value })}
      />
      <Stack direction="row" spacing={1} flexWrap="wrap">
        <Button variant="outlined" onClick={generateMC} disabled={!data.text || busy.key === "reading-mc"}>
          Çoktan Seçmeli
        </Button>
        <Button variant="outlined" onClick={generateFB} disabled={!data.text || busy.key === "reading-fb"}>
          Boşluk Doldurma
        </Button>
        <Button variant="outlined" onClick={generateSB} disabled={!data.text || busy.key === "reading-sb"}>
          Cümle Kurma
        </Button>
      </Stack>
    </Stack>
  );
}

function ListeningForm({
  data,
  patchGen,
  patchQGen,
  patchData,
  onAudioFile,
  generateConv,
  generateMC,
  generateFB,
  generateVocab,
  busy,
}) {
  const g = data.generation;
  const q = data.questionGen;
  return (
    <Stack spacing={2}>
      <SectionTitle>1) Diyalog Üret</SectionTitle>
      <Stack direction="row" spacing={2}>
        <TextField label="Karakter 1" value={g.character1} onChange={(e) => patchGen({ character1: e.target.value })} />
        <TextField select label="Cinsiyet 1" value={g.gender1} onChange={(e) => patchGen({ gender1: e.target.value })} sx={{ width: 140 }}>
          {GENDERS.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField label="Karakter 2" value={g.character2} onChange={(e) => patchGen({ character2: e.target.value })} />
        <TextField select label="Cinsiyet 2" value={g.gender2} onChange={(e) => patchGen({ gender2: e.target.value })} sx={{ width: 140 }}>
          {GENDERS.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
      </Stack>
      <Stack direction="row" spacing={2}>
        <TextField select label="CEFR" value={g.difficulty} onChange={(e) => patchGen({ difficulty: e.target.value })} sx={{ width: 120 }}>
          {CEFR.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField select label="Uzunluk" value={g.length} onChange={(e) => patchGen({ length: e.target.value })} sx={{ width: 160 }}>
          {LISTENING_LENGTHS.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField label="Konu" value={g.topic} onChange={(e) => patchGen({ topic: e.target.value })} fullWidth />
      </Stack>
      <Stack direction="row" spacing={2}>
        <TextField label="Hedef gramer (virgülle)" value={g.target_grammar} onChange={(e) => patchGen({ target_grammar: e.target.value })} fullWidth />
        <TextField label="Hedef kelimeler (virgülle)" value={g.target_vocabulary} onChange={(e) => patchGen({ target_vocabulary: e.target.value })} fullWidth />
      </Stack>
      <FormControlLabel
        control={
          <Switch checked={!!g.with_audio} onChange={(e) => patchGen({ with_audio: e.target.checked })} />
        }
        label="Ses dosyalarını da üret (base64 WAV)"
      />
      <Button variant="outlined" onClick={generateConv} disabled={busy.key === "listening-conv"}>
        Diyalog Üret
      </Button>

      <Button component="label" variant="text">
        Veya manuel ses yükle
        <input hidden type="file" accept="audio/*" onChange={onAudioFile} />
      </Button>
      {data.audioBase64 && <audio controls src={data.audioBase64} style={{ width: "100%" }} />}

      {data.audioFiles?.length > 0 && (
        <Box>
          <Typography fontWeight={700} sx={{ mb: 1 }}>
            Üretilen ses parçaları ({data.audioFiles.length})
          </Typography>
          <Stack spacing={1}>
            {data.audioFiles.map((af, i) => {
              const raw =
                af.audio_data ||
                af.audioData ||
                af.audio_base64 ||
                af.audioBase64 ||
                af.base64 ||
                af.audio ||
                "";
              const src = raw
                ? raw.startsWith("data:")
                  ? raw
                  : `data:audio/wav;base64,${raw}`
                : "";
              return (
                <Box
                  key={i}
                  sx={{ p: 1, border: "1px solid #eee", borderRadius: 1.5 }}
                >
                  <Typography sx={{ fontSize: 12, fontWeight: 700 }}>
                    {asString(af.filename) || `parça ${i + 1}`}
                    {af.speaker ? ` • ${asString(af.speaker)}` : ""}
                  </Typography>
                  {af.text && (
                    <Typography sx={{ fontSize: 12, color: "text.secondary", mb: 0.5 }}>
                      {asString(af.text)}
                    </Typography>
                  )}
                  {src ? (
                    <audio controls src={src} style={{ width: "100%" }} />
                  ) : (
                    <Typography sx={{ fontSize: 11, color: "error.main" }}>
                      Ses verisi yok
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Stack>
        </Box>
      )}

      <TextField
        label="Transkript"
        multiline
        minRows={5}
        value={data.transcript}
        onChange={(e) => patchData({ transcript: e.target.value })}
      />

      <Divider />
      <SectionTitle>2) Sorular Üret</SectionTitle>
      <Stack direction="row" spacing={2}>
        <TextField label="Konuşmacı" value={q.speaker} onChange={(e) => patchQGen({ speaker: e.target.value })} sx={{ width: 200 }} />
        <TextField type="number" label="Soru sayısı" value={q.question_count} onChange={(e) => patchQGen({ question_count: e.target.value })} sx={{ width: 140 }} />
        <TextField label="Ek detay" value={q.additional_details} onChange={(e) => patchQGen({ additional_details: e.target.value })} fullWidth />
      </Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap">
        <Button variant="outlined" onClick={generateMC} disabled={!data.transcript || busy.key === "listening-mc"}>
          Çoktan Seçmeli
        </Button>
        <Button variant="outlined" onClick={generateFB} disabled={!data.transcript || busy.key === "listening-fb"}>
          Boşluk Doldurma
        </Button>
        <Button variant="outlined" onClick={generateVocab} disabled={!data.transcript || busy.key === "listening-vocab"}>
          Vocabulary Quiz
        </Button>
      </Stack>
    </Stack>
  );
}

function WritingForm({ data, patchGen, generateTask, busy }) {
  const g = data.generation;
  return (
    <Stack spacing={2}>
      <SectionTitle>Writing Görevi Üret</SectionTitle>
      <TextField label="Konu" value={g.topic} onChange={(e) => patchGen({ topic: e.target.value })} />
      <Stack direction="row" spacing={2}>
        <TextField label="Tip" value={g.writing_type} onChange={(e) => patchGen({ writing_type: e.target.value })} sx={{ width: 200 }} />
        <TextField select label="CEFR" value={g.difficulty} onChange={(e) => patchGen({ difficulty: e.target.value })} sx={{ width: 120 }}>
          {CEFR.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
        </TextField>
        <TextField label="Hedef tense" value={g.target_tense} onChange={(e) => patchGen({ target_tense: e.target.value })} sx={{ width: 200 }} />
      </Stack>
      <Stack direction="row" spacing={2}>
        <TextField label="Hedef kelimeler (virgülle)" value={g.target_vocabulary} onChange={(e) => patchGen({ target_vocabulary: e.target.value })} fullWidth />
        <TextField label="Hedef gramer (virgülle)" value={g.target_grammar} onChange={(e) => patchGen({ target_grammar: e.target.value })} fullWidth />
      </Stack>
      <TextField label="Ek detay" value={g.additional_details} onChange={(e) => patchGen({ additional_details: e.target.value })} multiline minRows={2} />
      <Button variant="outlined" onClick={generateTask} disabled={busy.key === "writing-task"}>
        Görevi Üret
      </Button>
      {data.taskInstruction && (
        <Paper sx={{ p: 2, bgcolor: "#fafafa" }}>
          <Typography fontWeight={700}>Görev:</Typography>
          <Typography sx={{ whiteSpace: "pre-wrap" }}>{data.taskInstruction}</Typography>
          {data.tips?.length > 0 && (
            <>
              <Typography fontWeight={700} sx={{ mt: 1 }}>İpuçları:</Typography>
              {data.tips.map((t, i) => <Typography key={i}>• {t}</Typography>)}
            </>
          )}
          {data.suggestedWordCount > 0 && (
            <Typography sx={{ mt: 1, fontSize: 13 }}>
              Önerilen kelime sayısı: {data.suggestedWordCount}
            </Typography>
          )}
        </Paper>
      )}
    </Stack>
  );
}

