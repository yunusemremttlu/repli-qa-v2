import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = path.resolve(__dirname, "../catalog.json");

export const CATALOG = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf-8"));
export const CLIPS = new Map(CATALOG.map((clip) => [clip.clip_id, clip]));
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

function makeDecision(startedAt, clipId, confidence, reason, fallback, layer) {
  const safeId = CLIPS.has(clipId) ? clipId : FALLBACK_ID;
  const clip = CLIPS.get(safeId);
  return {
    clip_id: safeId,
    category: clip.category,
    confidence,
    reason,
    fallback,
    layer,
    latency_ms: Number((performance.now() - startedAt).toFixed(3)),
  };
}

export async function route(query, _options = {}) {
  const startedAt = performance.now();
  const trimmed = typeof query === "string" ? query.trim() : "";

  if (trimmed.length < 2) {
    return makeDecision(
      startedAt,
      FALLBACK_ID,
      1.0,
      "Boş veya çok kısa girdi; güvenli fallback seçildi.",
      true,
      "fallback"
    );
  }

  if (trimmed.length > 500) {
    return makeDecision(
      startedAt,
      FALLBACK_ID,
      1.0,
      "Girdi uzunluk sınırını aşıyor; güvenli fallback seçildi.",
      true,
      "fallback"
    );
  }

  return makeDecision(
    startedAt,
    FALLBACK_ID,
    0.5,
    "Henüz eşleşme katmanı eklenmedi.",
    true,
    "fallback"
  );
}
