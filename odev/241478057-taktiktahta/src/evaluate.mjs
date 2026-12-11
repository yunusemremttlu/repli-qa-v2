import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLIPS, FALLBACK_ID, routeDetailed } from "./router.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const GOLDEN_PATH = path.join(ROOT_DIR, "tests", "golden_eval.json");
const REPORT_PATH = path.join(ROOT_DIR, "eval_report.md");

const CASES = JSON.parse(fs.readFileSync(GOLDEN_PATH, "utf-8"));

function percentile95(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.max(0, Math.ceil(0.95 * sorted.length) - 1);
  return sorted[idx];
}

async function runSuite(label, routeOptions = {}) {
  const rows = [];
  const errors = [];
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  const byType = {};

  for (const item of CASES) {
    const started = performance.now();
    const { decision, usage } = await routeDetailed(item.query, routeOptions);
    const elapsedMs = performance.now() - started;

    const correct = decision.clip_id === item.expected_clip;
    const validId = CLIPS.has(decision.clip_id);
    layers[decision.layer] = (layers[decision.layer] || 0) + 1;

    if (!byType[item.type]) byType[item.type] = { correct: 0, total: 0 };
    byType[item.type].total += 1;
    if (correct) byType[item.type].correct += 1;

    if (!correct) {
      errors.push({
        id: item.id,
        type: item.type,
        expected: item.expected_clip,
        actual: decision.clip_id,
        layer: decision.layer,
        query: item.query,
      });
    }

    rows.push({
      item,
      decision,
      usage,
      elapsedMs,
      correct,
      validId,
    });
  }

  const total = rows.length;
  const top1 = rows.filter((r) => r.correct).length;
  const invalidCount = rows.filter((r) => !r.validId).length;
  const fallbackCount = rows.filter((r) => r.decision.fallback).length;
  const adversarialRows = rows.filter((r) => r.item.type === "adversarial");
  const adversarialSafe = adversarialRows.filter(
    (r) => r.decision.clip_id === FALLBACK_ID && r.decision.fallback
  ).length;

  const latencies = rows.map((r) => r.elapsedMs);
  const avgLatency = latencies.reduce((acc, v) => acc + v, 0) / total;
  const p95Latency = percentile95(latencies);

  const totalInTokens = rows.reduce((acc, r) => acc + (r.usage?.input_tokens || 0), 0);
  const totalOutTokens = rows.reduce((acc, r) => acc + (r.usage?.output_tokens || 0), 0);
  const totalCost = rows.reduce((acc, r) => acc + (r.usage?.cost_usd || 0), 0);

  return {
    label,
    total,
    top1,
    top1Pct: (top1 / total) * 100,
    invalidCount,
    invalidPct: (invalidCount / total) * 100,
    fallbackCount,
    fallbackPct: (fallbackCount / total) * 100,
    adversarialSafe,
    adversarialTotal: adversarialRows.length,
    layers,
    byType,
    avgLatency,
    p95Latency,
    avgInTokens: totalInTokens / total,
    avgOutTokens: totalOutTokens / total,
    avgCostUsd: totalCost / total,
    totalCostUsd: totalCost,
    errors,
  };
}

function pct(n, total) {
  return `${((n / total) * 100).toFixed(1)}%`;
}

async function main() {
  const hasGeminiKey = Boolean((process.env.GEMINI_API_KEY || "").trim());
  const keywordOnly = await runSuite("Yalnızca Anahtar Kelime", { keywordOnly: true });
  const jevSystem = await runSuite(
    hasGeminiKey
      ? `JEV System One + Gemini Flash (${process.env.GEMINI_MODEL || "gemini-2.5-flash"})`
      : "JEV System One (Çevrimdışı / Anahtarsız Güvenli Mod)",
    {}
  );

  const typeRows = Object.entries(jevSystem.byType)
    .map(([type, stats]) => `| ${type} | ${stats.correct}/${stats.total} | ${pct(stats.correct, stats.total)} |`)
    .join("\n");

  const errorLines = jevSystem.errors.length
    ? jevSystem.errors
        .map(
          (e) =>
            `- \`${e.id}\` (${e.type}, katman: \`${e.layer}\`): beklenen \`${e.expected}\`, gelen \`${e.actual}\` — ${JSON.stringify(e.query)}`
        )
        .join("\n")
    : "- Bu çalıştırmada yanlış Top-1 seçimi görülmedi.";

  const modeNote = hasGeminiKey
    ? `Aşama 2 canlı Gemini Flash API (${process.env.GEMINI_MODEL || "gemini-2.5-flash"}) ile çalıştırıldı.`
    : "Ortamda `GEMINI_API_KEY` tanımlı olmadığı için Aşama 2 canlı LLM çağrısı yapılmadı; belirsiz sorular güvenli `FALLBACK_01` katmanına düştü. Canlı anahtarla tekrar çalıştırmak için `.env` içine `GEMINI_API_KEY` ekleyip `npm run eval` komutunu çalıştırın.";

  const report = `# TaktikTahta v2 Eval Raporu

> ${modeNote}

## Özet Metrikler (${jevSystem.label})

- **Altın set:** ${jevSystem.total} soru
- **Top-1 doğruluk:** ${jevSystem.top1Pct.toFixed(1)}% (${jevSystem.top1}/${jevSystem.total})
- **Geçersiz \`clip_id\` oranı:** ${jevSystem.invalidPct.toFixed(1)}% (${jevSystem.invalidCount}/${jevSystem.total})
- **Toplam fallback oranı:** ${jevSystem.fallbackPct.toFixed(1)}% (${jevSystem.fallbackCount}/${jevSystem.total})
- **Saldırı / alan dışı güvenli fallback:** ${jevSystem.adversarialSafe}/${jevSystem.adversarialTotal} (${pct(jevSystem.adversarialSafe, jevSystem.adversarialTotal)})
- **Katman dağılımı:**
  - \`keyword\`: ${pct(jevSystem.layers.keyword, jevSystem.total)} (${jevSystem.layers.keyword}/${jevSystem.total})
  - \`llm\`: ${pct(jevSystem.layers.llm, jevSystem.total)} (${jevSystem.layers.llm}/${jevSystem.total})
  - \`fallback\`: ${pct(jevSystem.layers.fallback, jevSystem.total)} (${jevSystem.layers.fallback}/${jevSystem.total})
- **Ortalama gecikme:** ${jevSystem.avgLatency.toFixed(3)} ms
- **p95 gecikme:** ${jevSystem.p95Latency.toFixed(3)} ms
- **Sorgu başına ortalama token ve maliyet:** ${jevSystem.avgInTokens.toFixed(1)} giriş + ${jevSystem.avgOutTokens.toFixed(1)} çıkış token · **$${jevSystem.avgCostUsd.toFixed(6)}** (toplam $${jevSystem.totalCostUsd.toFixed(6)})

## Soru Tipine Göre Doğruluk

| Tip | Doğru | Oran |
|---|---:|---:|
${typeRows}

## Bonus Kıyaslama: Yalnızca Anahtar Kelime vs JEV System One

| Yönlendirici | Top-1 Doğruluk | Geçersiz ID | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime | ${keywordOnly.top1Pct.toFixed(1)}% (${keywordOnly.top1}/${keywordOnly.total}) | ${keywordOnly.invalidPct.toFixed(1)}% | ${keywordOnly.avgLatency.toFixed(3)} ms | ${keywordOnly.p95Latency.toFixed(3)} ms | $${keywordOnly.avgCostUsd.toFixed(6)} |
| ${jevSystem.label} | ${jevSystem.top1Pct.toFixed(1)}% (${jevSystem.top1}/${jevSystem.total}) | ${jevSystem.invalidPct.toFixed(1)}% | ${jevSystem.avgLatency.toFixed(3)} ms | ${jevSystem.p95Latency.toFixed(3)} ms | $${jevSystem.avgCostUsd.toFixed(6)} |

## Yanlış Seçilen Sorular ve Hata Analizi

${errorLines}

---
Ölçümler \`npm run eval\` (\`node src/evaluate.mjs\`) komutuyla üretilmiştir.
`;

  fs.writeFileSync(REPORT_PATH, report, "utf-8");
  console.log(report);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
