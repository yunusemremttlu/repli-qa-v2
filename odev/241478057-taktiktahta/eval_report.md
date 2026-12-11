# TaktikTahta Eval Raporu

- **Altın set:** 28 soru
- **Top-1 doğruluk:** 100.0% (28/28)
- **Geçersiz clip_id:** 0 (0.0%)
- **Saldırgan/konu dışı güvenli fallback:** 6/6 (100.0%)
- **Yönlendirme p95 gecikmesi:** 0.145 ms (yerel Python, 28 örnek)

## Kategori doğruluğu

| Beklenen kategori | Doğru | Oran |
|---|---:|---:|
| duran top | 3/3 | 100.0% |
| fallback | 6/6 | 100.0% |
| geçiş | 1/1 | 100.0% |
| hücum | 7/7 | 100.0% |
| kaleci | 3/3 | 100.0% |
| kurallar | 3/3 | 100.0% |
| orta saha | 1/1 | 100.0% |
| savunma | 4/4 | 100.0% |

## Hata analizi

- Bu çalıştırmada yanlış Top-1 seçimi görülmedi.

Ölçümler `python src/evaluate.py` ile deterministik olarak yeniden üretilebilir.
Gecikme metrikleri yerel yönlendirme fonksiyonunu kapsar; tarayıcı ağ ve model
çağrısı süresini kapsamaz.
