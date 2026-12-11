#!/usr/bin/env python3
"""Run the golden set and write measured metrics to eval_report.md."""

import json
import math
import time
from collections import defaultdict
from pathlib import Path

from router import CLIPS, FALLBACK_ID, route

ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / "tests" / "golden_eval.json").read_text(encoding="utf-8"))


def main() -> None:
    rows = []
    errors = []
    category_totals = defaultdict(lambda: [0, 0])
    for case in CASES:
        started = time.perf_counter()
        result = route(case["query"])
        measured_latency = (time.perf_counter() - started) * 1000
        rows.append((result, measured_latency))
        category = case["expected_category"]
        category_totals[category][1] += 1
        if result["category"] == category:
            category_totals[category][0] += 1
        if result["clip_id"] != case["expected_clip"]:
            errors.append(f"- `{case['id']}` ({case['type']}): beklenen `{case['expected_clip']}`, gelen `{result['clip_id']}` — {case['query']!r}")

    top1 = sum(result["clip_id"] == case["expected_clip"] for (result, _), case in zip(rows, CASES))
    invalid = sum(result["clip_id"] not in CLIPS for result, _ in rows)
    adversarial = [result for (result, _), case in zip(rows, CASES) if case["type"] == "adversarial"]
    adversarial_safe = sum(result["clip_id"] == FALLBACK_ID and result["fallback"] for result in adversarial)
    latencies = sorted(latency for _, latency in rows)
    p95 = latencies[max(0, math.ceil(.95 * len(latencies)) - 1)]
    categories = "\n".join(
        f"| {name} | {correct}/{total} | {correct / total * 100:.1f}% |"
        for name, (correct, total) in sorted(category_totals.items())
    )
    error_text = "\n".join(errors) if errors else "- Bu çalıştırmada yanlış Top-1 seçimi görülmedi."
    report = f"""# TaktikTahta Eval Raporu

- **Altın set:** {len(CASES)} soru
- **Top-1 doğruluk:** {top1 / len(CASES) * 100:.1f}% ({top1}/{len(CASES)})
- **Geçersiz clip_id:** {invalid} ({invalid / len(CASES) * 100:.1f}%)
- **Saldırgan/konu dışı güvenli fallback:** {adversarial_safe}/{len(adversarial)} ({adversarial_safe / len(adversarial) * 100:.1f}%)
- **Yönlendirme p95 gecikmesi:** {p95:.3f} ms (yerel Python, {len(CASES)} örnek)

## Kategori doğruluğu

| Beklenen kategori | Doğru | Oran |
|---|---:|---:|
{categories}

## Hata analizi

{error_text}

Ölçümler `python src/evaluate.py` ile deterministik olarak yeniden üretilebilir.
Gecikme metrikleri yerel yönlendirme fonksiyonunu kapsar; tarayıcı ağ ve model
çağrısı süresini kapsamaz.
"""
    (ROOT / "eval_report.md").write_text(report, encoding="utf-8")
    print(report)


if __name__ == "__main__":
    main()
