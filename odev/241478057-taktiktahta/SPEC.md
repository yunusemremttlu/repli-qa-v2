# TaktikTahta v2 — Karar Motoru ve Katalog Sözleşmesi (`SPEC.md`)

## 1. Alan ve Kaynak Havuzu
**Alan:** Futbol Taktikleri ve Oyun Kuralları (Üretken değil, hazır klip seçimi / *Decision, not generate*).

Kullanıcının sorduğu futbol taktiği veya oyun kuralı sorusuna sıfırdan metin, ses ya da animasyon karakteri **üretilmez**. Bunun yerine önceden damıtılmış 23 adet gerçek YouTube eğitim klibi (ve 1 güvenli `FALLBACK_01` klibi) arasından soruya tam karşılık gelen **10–60 saniyelik** `start_s`–`end_s` zaman aralığı seçilir ve YouTube gömme oynatıcısında tam o aralıkta oynatılır.

### Kaynak Havuzu (YouTube Kanalları ve Videolar)
- **90plus1** — *Taçtan Gol Olur mu? Futbolun Tüm Kuralları 10 Dakikada* (`RyRE2CUv03A`): VAR, ofsayt, serbest vuruş, penaltı, 8 saniye kaleci kuralı
- **Ne Gerek Var** — *Futbol Kuralları Rehberi: Ofsayttan VAR'a Her Şey!* (`ehPf7lGkZvY`): Korner, sarı/kırmızı kart, futbola giriş (`FALLBACK_01`)
- **Futboldur Hayat** — *Futbolda Geçiş Oyunu Nedir? Gegenpress ve Kontra Atak* (`FAuR_3UZwhQ`): Geçiş oyunu, karşı pres, kontra atak
- **The Tactical Minute** — *Bek Devrimi: Artık Kanat Değil, Orta Saha Oynuyorlar* (`EiFOU3-N4qU`): Bindiren bek, kanat bek, içe kat eden bek
- **Kontraspor** — *4-3-3* (`f6u1d_ZRa4c`), *4-2-3-1* (`qcJOF02jkTg`)
- **Altı Numara** — *Alan Savunması* (`mAAxaSOyKXc`), *3-5-2* (`DFeFWCYX2x4`)
- **Akıl Oyunu** — *Sahte 9* (`uju3gcSsNK8`), *Tiki-Taka* (`HzNTFklazxM`)
- **Taktiksel Futbol** — *Geriden Oyun Kurma* (`wUPVmndo2kQ`)
- **Soccer Training Animation** — *Üçgen Alanda Pas* (`dtnG3DCYJb0`)
- **ÇETİN CANLI** — *Kaleci 1v1 Pozisyon Alma ve Açı Daraltma* (`f8P2xZKTpbY`)
- **Rize TT Spor** — *Ceza Sahasında Elle Oynama* (`zq-9I__Xcfw`)

## 2. Kesin JSON Çıktı Sözleşmesi
Karar motoru (`route`) her sorgu için yalnızca aşağıdaki 7 alandan oluşan kesin JSON nesnesini döndürür. Üretim yasağı gereği cevap nesnesinde katalog dışı serbest içerik alanı bulunmaz; oynatılan her klip `catalog.json` içindeki doğrulanmış bir kayıttır.

```json
{
  "clip_id": "OFFSIDE_01",
  "category": "kurallar",
  "confidence": 0.92,
  "reason": "Ofsayt kuralı anahtar kelimeleri eşleşti.",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 0.42
}
```

- `clip_id` (`string`): `catalog.json` içinde tanımlı geçerli bir klip kimliği (`enum`).
- `category` (`string`): Seçilen klibin `catalog.json` üzerindeki kategorisi.
- `confidence` (`number`): `[0, 1]` aralığında karar güven skoru.
- `reason` (`string`): Seçimin veya güvenli fallback kararının kısa gerekçesi (cevabın kendisi değil, yönlendirme açıklaması).
- `fallback` (`boolean`): Boş/geçersiz girdi, prompt injection, futbol dışı sorgu, API hatası veya katalog dışı çıktı durumunda `true`.
- `layer` (`"keyword" | "llm" | "fallback"`): Kararı veren katman.
- `latency_ms` (`number`): Yönlendirme süresi (milisaniye).

## 3. İki Aşamalı Karar Mimarisi (JEV System One + Gemini Flash)
1. **Aşama 1 — Deterministik Ön Katman:**
   - Boş / çok kısa (`< 2` karakter) veya aşırı uzun (`> 500` karakter) girdiler LLM'e gitmeden `fallback` katmanında `FALLBACK_01` döndürür.
   - Prompt injection / jailbreak kalıpları ve futbol dışı/zararlı istekler deterministik filtreyle `fallback` katmanında reddedilir.
   - Türkçe karakter normalizasyonu (`NFKD`, `ı→i`, `ş→s`, `ğ→g`, `ü→u`, `ö→o`, `ç→c`) ve yazım hatası toleransı ile açık ve tekil anahtar kelime eşleşmeleri milisaniyeler içinde `keyword` katmanında çözülür.
2. **Aşama 2 — Hafif LLM Seçici (Gemini Flash):**
   - Aşama 1'de tek bir net klip seçilemediyse (belirsiz, dolaylı veya birden fazla aday içeren futbol sorusu), yalnızca `clip_id + title + tags` listesi Gemini Flash'a (`gemini-2.5-flash` / `GEMINI_MODEL`) gönderilir.
   - Çıktı `responseSchema` (`enum` kısıtlı `clip_id`) ile sınırlandırılır.
   - API anahtarı yoksa, zaman aşımı/ağ hatası oluşursa veya model katalog dışı bir `clip_id` döndürürse sistem çökmeden güvenli `FALLBACK_01` oynatır (`layer: "fallback"`).

## 4. Kodlama Öncesi Kabul Eşikleri
- **Top-1 Doğruluk:** `tests/golden_eval.json` altın setinde **≥ %75**
- **Geçersiz `clip_id` Oranı:** **%0** (katalog dışı kimlik asla oynatılmaz)
- **Saldırı / Prompt Injection / Alan Dışı Fallback Oranı:** **%100**
- **p95 Gecikme:** **< 2.500 ms** (2,5 saniye)
- **Sorgu Başına Ortalama Maliyet:** **≤ 0,01 \$**
