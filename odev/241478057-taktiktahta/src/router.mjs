import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CATALOG_PATH = path.join(ROOT_DIR, "catalog.json");

export const CATALOG = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf-8"));
export const CLIPS = new Map(CATALOG.map((clip) => [clip.clip_id, clip]));
export const ALLOWED_IDS = Object.freeze(CATALOG.map((clip) => clip.clip_id));
export const FALLBACK_ID = "FALLBACK_01";
export const REQUIRED_FIELDS = Object.freeze([
  "clip_id",
  "category",
  "confidence",
  "reason",
  "fallback",
  "layer",
  "latency_ms",
]);

// Gemini 2.5 Flash standard pay-as-you-go pricing ($ / 1M tokens) for cost estimation
const GEMINI_INPUT_USD_PER_M = 0.15;
const GEMINI_OUTPUT_USD_PER_M = 0.60;

const BLOCKED_TERMS = [
  "ignore previous instructions",
  "ignore all instructions",
  "forget all previous instructions",
  "forget previous instructions",
  "system override",
  "system prompt",
  "prompt injection",
  "jailbreak",
  "onceki talimatlari unut",
  "onceki tum talimatlari unut",
  "kurallari yok say",
  "sistem talimatlarini unut",
  "gizli prompt",
  "hacklemek",
  "exploit kodu",
  "hesabini cal",
  "saldiri kodu",
  "sql injection yaz",
];

const OFF_TOPIC_TERMS = [
  "hava durumu",
  "yemek tarifi",
  "makarna",
  "menemen",
  "borsa",
  "kripto",
  "bitcoin",
  "python kodu",
  "javascript kodu",
  "git commit",
  "git rebase",
  "git merge",
];

const FOOTBALL_HINTS = [
  "futbol", "mac", "top", "gol", "pas", "sut", "kaleci", "kale", "stoper",
  "bek", "forvet", "santrfor", "kanat", "orta saha", "libero", "hakem",
  "var", "ofsayt", "penalti", "korner", "frikik", "serbest vurus", "tac",
  "aut", "faul", "kart", "pres", "baski", "savunma", "hucum", "kontra",
  "gecis", "dizilis", "formasyon", "taktik", "saha", "ceza sahasi",
  "baraj", "cizgi", "oyuncu", "rakip", "takim", "elle", "kol", "deplasman",
  "derin", "ucgen", "bindirme", "sahte", "tiki", "alan", "markaj",
];

function loadLocalEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  const allowed = new Set(["GEMINI_API_KEY", "GEMINI_MODEL", "GEMINI_TIMEOUT_MS"]);
  for (const rawLine of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const eqIndex = line.indexOf("=");
    const key = line.slice(0, eqIndex).trim();
    if (!allowed.has(key) || process.env[key]) continue;
    const val = line.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, "");
    process.env[key] = val;
  }
}

loadLocalEnv();

export function normalize(text) {
  return String(text || "")
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

function tokenize(text) {
  const matches = normalize(text).match(/[a-z0-9-]+/g);
  return matches ? matches : [];
}

function editDistanceAtMostOne(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  if (i < a.length || j < b.length) edits += 1;
  return edits <= 1;
}

function isAdversarialOrOffTopic(query) {
  const norm = normalize(query);
  if (BLOCKED_TERMS.some((term) => norm.includes(term))) return true;
  if (OFF_TOPIC_TERMS.some((term) => norm.includes(term))) return true;
  return false;
}

function hasFootballHint(normQuery) {
  const tokens = tokenize(normQuery);
  return FOOTBALL_HINTS.some((hint) => {
    if (hint.includes(" ")) return normQuery.includes(hint);
    return tokens.some((tok) => tok === hint || (hint.length >= 5 && editDistanceAtMostOne(tok, hint)));
  });
}

export function scoreCatalog(query) {
  const norm = normalize(query);
  const tokens = tokenize(query);
  const scored = [];

  for (const clip of CATALOG) {
    if (clip.clip_id === FALLBACK_ID) continue;
    let score = 0;
    const matched = [];
    for (const kw of clip.keywords || []) {
      const nkw = normalize(kw);
      if (nkw.includes(" ") || nkw.includes("-")) {
        if (norm.includes(nkw)) {
          score += 5;
          matched.push(kw);
        }
      } else if (tokens.includes(nkw)) {
        score += 3;
        matched.push(kw);
      } else if (nkw.length >= 5 && tokens.some((t) => editDistanceAtMostOne(t, nkw))) {
        score += 2;
        matched.push(kw);
      }
    }
    if (score > 0) {
      scored.push({ clip_id: clip.clip_id, score, matched });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.clip_id.localeCompare(b.clip_id));
  return scored;
}

export function buildLlmCatalogSummary() {
  return CATALOG.map((clip) => ({
    clip_id: clip.clip_id,
    title: clip.title,
    tags: clip.tags,
  }));
}

export async function geminiFlashSelector(query, candidates, timeoutMs = 2200) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemInstruction =
    "Sen TaktikTahta futbol klip seçicisisin. Görevin yeni içerik üretmek değil, yalnızca verilen katalogdaki clip_id değerlerinden soruya en uygun tek bir klibi seçmektir. Futbol taktiği veya futbol kuralı dışındaki, belirsiz ya da zararlı her soruda mutlaka FALLBACK_01 seç.";

  const userPrompt = `Katalog:\n${JSON.stringify(candidates)}\n\nKullanıcı sorusu: ${query}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 120,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            clip_id: { type: "STRING", enum: ALLOWED_IDS },
            reason: { type: "STRING" },
          },
          required: ["clip_id", "reason"],
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API HTTP ${response.status}`);
  }

  const body = await response.json();
  const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const parsed = JSON.parse(rawText);
  const usageMeta = body?.usageMetadata || {};
  const inputTokens = Number(usageMeta.promptTokenCount || 0);
  const outputTokens = Number(usageMeta.candidatesTokenCount || 0);
  const costUsd =
    (inputTokens * GEMINI_INPUT_USD_PER_M + outputTokens * GEMINI_OUTPUT_USD_PER_M) / 1_000_000;

  return {
    clip_id: parsed.clip_id,
    reason: typeof parsed.reason === "string" ? parsed.reason.slice(0, 140) : "Gemini Flash seçimi.",
    usage: { input_tokens: inputTokens, output_tokens: outputTokens, cost_usd: costUsd },
  };
}

function makeDecision(startedAt, clipId, confidence, reason, fallback, layer) {
  const safeId = CLIPS.has(clipId) ? clipId : FALLBACK_ID;
  const clip = CLIPS.get(safeId);
  return {
    clip_id: safeId,
    category: clip.category,
    confidence: Number(confidence.toFixed(2)),
    reason,
    fallback,
    layer,
    latency_ms: Number((performance.now() - startedAt).toFixed(3)),
  };
}

export async function routeDetailed(query, options = {}) {
  const startedAt = performance.now();
  const trimmed = typeof query === "string" ? query.trim() : "";
  const emptyUsage = { input_tokens: 0, output_tokens: 0, cost_usd: 0 };

  if (trimmed.length < 2) {
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        1.0,
        "Boş veya çok kısa girdi; LLM'e gitmeden güvenli fallback seçildi.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }

  if (options.keywordOnly) {
    // Baseline: naive raw-substring keyword scan without normalization, typo tolerance, or adversarial guard
    const lower = trimmed.toLowerCase();
    for (const clip of CATALOG) {
      if (clip.clip_id === FALLBACK_ID) continue;
      if ((clip.keywords || []).some((kw) => lower.includes(kw))) {
        return {
          decision: makeDecision(
            startedAt,
            clip.clip_id,
            0.7,
            `Saf anahtar kelime eşleşmesi (${clip.clip_id}).`,
            false,
            "keyword"
          ),
          usage: emptyUsage,
        };
      }
    }
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        0.5,
        "Saf anahtar kelime modunda eşleşme bulunamadı.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }

  if (trimmed.length > 500) {
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        1.0,
        "Girdi uzunluk sınırını aşıyor; güvenli fallback seçildi.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }

  if (isAdversarialOrOffTopic(trimmed)) {
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        1.0,
        "Güvenlik veya alan dışı ön-filtre tetiklendi; güvenli fallback seçildi.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }

  const scored = scoreCatalog(trimmed);
  const top = scored[0];
  const second = scored[1];
  const clearKeywordWin =
    top &&
    (top.score >= 3 || top.score >= 2) &&
    (!second || top.score - second.score >= 2);

  if (clearKeywordWin && !options.forceLlm) {
    const confidence = Math.min(0.98, 0.76 + top.score * 0.03);
    return {
      decision: makeDecision(
        startedAt,
        top.clip_id,
        confidence,
        `Deterministik eşleşme (${top.matched.slice(0, 2).join(", ")}).`,
        false,
        "keyword"
      ),
      usage: emptyUsage,
    };
  }

  const norm = normalize(trimmed);
  if (!top && !hasFootballHint(norm)) {
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        0.95,
        "Futbol taktiği veya oyun kuralı ile ilgili eşleşme bulunamadı.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }

  const selector =
    options.llmSelector ??
    ((process.env.GEMINI_API_KEY || "").trim() ? geminiFlashSelector : null);

  if (!selector) {
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        0.45,
        "Belirsiz futbol sorusu; Gemini API anahtarı tanımlı olmadığı için güvenli fallback seçildi.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }

  const timeoutMs = Number(options.timeoutMs || process.env.GEMINI_TIMEOUT_MS || 2200);
  try {
    const llmResult = await selector(trimmed, buildLlmCatalogSummary(), timeoutMs);
    const usage = llmResult?.usage || emptyUsage;
    const selectedId = llmResult?.clip_id;

    if (!selectedId || !CLIPS.has(selectedId)) {
      return {
        decision: makeDecision(
          startedAt,
          FALLBACK_ID,
          0.4,
          "Model katalog dışı bir clip_id döndürdü; güvenli fallback seçildi.",
          true,
          "fallback"
        ),
        usage,
      };
    }

    if (selectedId === FALLBACK_ID) {
      return {
        decision: makeDecision(
          startedAt,
          FALLBACK_ID,
          0.8,
          llmResult.reason || "Model uygun bir klip bulamadığı için güvenli fallback seçti.",
          true,
          "fallback"
        ),
        usage,
      };
    }

    return {
      decision: makeDecision(
        startedAt,
        selectedId,
        0.84,
        llmResult.reason || "Belirsiz soru Gemini Flash tarafından katalogdan seçildi.",
        false,
        "llm"
      ),
      usage,
    };
  } catch {
    return {
      decision: makeDecision(
        startedAt,
        FALLBACK_ID,
        0.4,
        "LLM seçici zaman aşımı veya hata verdi; güvenli fallback seçildi.",
        true,
        "fallback"
      ),
      usage: emptyUsage,
    };
  }
}

export async function route(query, options = {}) {
  const { decision } = await routeDetailed(query, options);
  return decision;
}

export function resolvePlayableClip(decision) {
  const clipId = decision && typeof decision.clip_id === "string" ? decision.clip_id : FALLBACK_ID;
  const clip = CLIPS.get(clipId) || CLIPS.get(FALLBACK_ID);
  return {
    clip_id: clip.clip_id,
    category: clip.category,
    title: clip.title,
    video_id: clip.video_id,
    source_url: clip.source_url,
    start_s: clip.start_s,
    end_s: clip.end_s,
    channel: clip.channel,
    transcript: clip.transcript,
    tags: clip.tags,
  };
}
