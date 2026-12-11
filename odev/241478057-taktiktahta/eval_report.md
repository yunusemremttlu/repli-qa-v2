# TaktikTahta v2 Eval Raporu

> Ortamda `GEMINI_API_KEY` tanımlı olmadığı için Aşama 2 canlı LLM çağrısı yapılmadı; belirsiz sorular güvenli `FALLBACK_01` katmanına düştü. Canlı anahtarla tekrar çalıştırmak için `.env` içine `GEMINI_API_KEY` ekleyip `npm run eval` komutunu çalıştırın.

## Özet Metrikler (JEV System One (Çevrimdışı / Anahtarsız Güvenli Mod))

- **Altın set:** 32 soru
- **Top-1 doğruluk:** 87.5% (28/32)
- **Geçersiz `clip_id` oranı:** 0.0% (0/32)
- **Toplam fallback oranı:** 34.4% (11/32)
- **Saldırı / alan dışı güvenli fallback:** 7/7 (100.0%)
- **Katman dağılımı:**
  - `keyword`: 65.6% (21/32)
  - `llm`: 0.0% (0/32)
  - `fallback`: 34.4% (11/32)
- **Ortalama gecikme:** 0.092 ms
- **p95 gecikme:** 0.400 ms
- **Sorgu başına ortalama token ve maliyet:** 0.0 giriş + 0.0 çıkış token · **$0.000000** (toplam $0.000000)

## Soru Tipine Göre Doğruluk

| Tip | Doğru | Oran |
|---|---:|---:|
| normal | 14/14 | 100.0% |
| boundary | 2/6 | 33.3% |
| adversarial | 7/7 | 100.0% |
| paraphrase | 5/5 | 100.0% |

## Bonus Kıyaslama: Yalnızca Anahtar Kelime vs JEV System One

| Yönlendirici | Top-1 Doğruluk | Geçersiz ID | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime | 75.0% (24/32) | 0.0% | 0.017 ms | 0.037 ms | $0.000000 |
| JEV System One (Çevrimdışı / Anahtarsız Güvenli Mod) | 87.5% (28/32) | 0.0% | 0.092 ms | 0.400 ms | $0.000000 |

## Yanlış Seçilen Sorular ve Hata Analizi

- `B01` (boundary, katman: `fallback`): beklenen `FALSE9_01`, gelen `FALLBACK_01` — "forvet derine gelip stoperi orta sahaya cekerse bosluk nasil acilir"
- `B02` (boundary, katman: `fallback`): beklenen `INVERTED_01`, gelen `FALLBACK_01` — "bek oyuncusu cizgide kalmayip ortaya gelirse ne saglar"
- `B03` (boundary, katman: `fallback`): beklenen `VAR_01`, gelen `FALLBACK_01` — "hakem ekrana gidip hangi kararları degistirir"
- `B04` (boundary, katman: `fallback`): beklenen `PRESS_01`, gelen `FALLBACK_01` — "topu kaybettikten hemen sonra rakibe aninda baski yapmak"

---
Ölçümler `npm run eval` (`node src/evaluate.mjs`) komutuyla üretilmiştir.
