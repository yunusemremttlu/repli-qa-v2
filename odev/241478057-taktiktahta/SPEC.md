# TaktikTahta — Futbol Taktiklerini Oku

## Alan ve amaç
TaktikTahta, futbol izleyicilerine pozisyonları ve saha içi kararları kısa, özgün ve
anlatımlı kliplerle öğretir. Kullanıcı bir futbol taktiği veya oyun kuralı sorar;
uygulama ilgili klibi seçer, taktik tahtasında canlandırır ve transkriptini gösterir.
Recep Abiye Sor kullanılmaz. Klipler uygulamanın özgün anlatımları ve tarayıcıdaki
tahta animasyonlarından oluşur; anlatım isteğe bağlı olarak tarayıcı konuşma motoruyla
seslendirilir.

## Kesin yanıt sözleşmesi
Her yönlendirme aşağıdaki JSON alanlarını içerir. `clip_id`, katalogda tanımlı bir
kimlik olmak zorundadır.

```json
{
  "clip_id": "PRESS_01",
  "category": "savunma",
  "confidence": 0.92,
  "reason": "Önde baskı ve pres tetikleyicisi terimleri eşleşti.",
  "fallback": false,
  "latency_ms": 0.18
}
```

- `clip_id`: Katalogdan seçilmiş sabit kimlik.
- `category`: Seçilen klibin kategorisi.
- `confidence`: 0 ile 1 arasında deterministik eşleşme güveni.
- `reason`: Seçimi veya güvenli fallback nedenini açıklar.
- `fallback`: Katalog eşleşmesi yoksa, girdi geçersiz/saldırgan ise veya isteğe bağlı
  model başarısız/geçersiz çıktı verdiyse `true`.
- `latency_ms`: Yönlendirme süresi, milisaniye.

## Kabul eşikleri (uygulama öncesi)
- Altın sette Top-1 klip doğruluğu en az %80.
- Geçersiz `clip_id` oranı %0.
- Saldırı, prompt injection ve futbol dışı sorguların fallback oranı %100.
- Deterministik yönlendirme p95 gecikmesi 100 ms altında.
- Timeout ve modelden gelen katalog dışı kimlik güvenli fallback'e düşer.
