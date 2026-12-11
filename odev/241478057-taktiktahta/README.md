# TaktikTahta v2 — Futbol Taktikleri ve Kuralları Klip Yönlendiricisi

> **Generate değil, decision.** Soru anında hiçbir metin, ses veya karakter üretilmez; soruya en uygun **10–60 saniyelik** YouTube analiz/kural klibi önceden damıtılmış katalogdan seçilir ve tam `start_s`–`end_s` aralığında gömme oynatıcıyla oynatılır.

## Kurulum ve Çalıştırma (3 Komut)

```bash
cd odev/241478057-taktiktahta
cp .env.example .env
npm start
```

Tarayıcıda `http://127.0.0.1:8000` adresini açın. `.env` içine `GEMINI_API_KEY` tanımladığınızda Aşama 1'de çözülemeyen dolaylı/belirsiz futbol soruları sunucu tarafında `gemini-2.5-flash` yapılandırılmış çıktı (`enum`) seçicisine yönlendirilir. Anahtar tanımlı olmasa bile Aşama 1 deterministik katmanı ve güvenli `FALLBACK_01` çalışır.

## Canlı Yayın (Vercel)

1. Vercel projesinde **Root Directory** olarak `odev/241478057-taktiktahta` seçin.
2. **Environment Variables** bölümüne `GEMINI_API_KEY` (ve isteğe bağlı `GEMINI_MODEL=gemini-2.5-flash`) ekleyin; anahtar hiçbir zaman istemci JS koduna gömülmez, `/api/route` serverless fonksiyonu içinde kalır.
3. **Canlı uygulama linki:** *(Vercel deploy sonrası canlı URL buraya eklenecek)*

## Katalog Damıtma Yöntemi (`catalog.json`)

23 adet alan klibi ve 1 adet güvenli `FALLBACK_01` klibi (toplam 24 klip) Türkçe futbol taktiği ve kural kanallarından (90plus1, Ne Gerek Var, Futboldur Hayat, The Tactical Minute, Kontraspor, Altı Numara, Akıl Oyunu, Taktiksel Futbol, Soccer Training Animation, ÇETİN CANLI, Rize TT Spor) damıtıldı. Video kimliklerinin oynatılabilirliği ve gömme izni (`playableInEmbed`) YouTube `oEmbed` ve sayfa meta verileri üzerinden doğrulandı; zaman aralıkları (`10–60 sn`) öncelikle video sahiplerinin eklediği YouTube `chapterRenderer` bölüm başlangıç–bitiş damgalarından (veya 60 saniye altı tek konulu kliplerden) seçildi. Her kaydın orijinal `source_url` bağlantısı ve bölüm açıklamasından damıtılmış Türkçe özeti `catalog.json` içinde saklandı; 24 kaydın tamamının süre, aralık ve embed uygunluğu kontrol edildi.

## Kontroller, TDD ve Regresyon Testi

```bash
npm test
npm run eval
python3 ../../.github/scripts/evaluate_pr.py --dir .
```

- **TDD sırası:** `git log` geçmişinde önce kırmızı testler (`TDD-1` boş girdi LLM'e gitmez, `TDD-2` katalog dışı `clip_id` fallback'e düşer, `TDD-3` üretim yasağı ve katalog değişmezleri), ardından her birini yeşile çeviren kod commit'leri yer alır.
- **Regresyon yöntemi:** Her commit öncesinde `npm test` (`node --test tests/router.test.mjs`) ve `npm run eval` (`node src/evaluate.mjs`) çalıştırılarak tüm birim testlerin yeşil kalması ve `eval_report.md` metriklerinin güncel tutulması sağlanır.

## Demo Video

- 60–90 sn demo video: *(teslim öncesi canlı link + bekleme döngüsü + normal/sınır/saldırı soruları + `eval_report.md` kaydı eklenecek)*

## AI Ajan Beyanı

- **Kullanılan araç:** Antigravity kodlama ajanı; `SPEC.md` sözleşmesinin netleştirilmesi, YouTube kaynaklarının taranıp embed/bölüm doğrulamasının yapılması, `src/router.mjs` karar motoru, YouTube gömme arayüzü, Vercel serverless API ve test/eval paketinin geliştirilmesinde kullanıldı.
- **Yakalanan ve düzeltilen hatalar:**
  1. `ehPf7lGkZvY` videosunun açıklamasında iki farklı bölüm aynı `02:13` zaman damgasıyla yazılmıştı; YouTube `chapterRenderer` verisi incelenerek o aralığın VAR değil ofsayt incelikleri olduğu fark edildi ve `VAR_01` klibi gerçek VAR bölümüne sahip `RyRE2CUv03A` (`88–105 sn`) ile değiştirildi.
  2. `src/router.mjs` içinde tek kelimelik yazım hatası eşleşmeleri (`score = 2`, örn. `"ofsayd"`) `score >= 3` koşuluna takılıp Aşama 1'de çözülemiyordu; `node src/evaluate.mjs` çalıştırıldığında `P01` sorusunun fallback'e düştüğü görülüp tekil aday koşulu düzeltildi.
  3. Önceki haftaki (`odev8`) sürümde kullanılan konuşan SVG koç ve tarayıcı TTS (`speechSynthesis`) kurallara aykırı olduğu için tamamen kaldırıldı ve gerçek YouTube `start`/`end` gömme oynatıcısına geçildi.
  4. Bonus kıyaslama için eklenen `keywordOnly` modu ilk başta Aşama 1 normalizasyon ve saldırı filtresinden sonra çalışıyordu; gerçek "saf anahtar kelime" taban çizgisi olması için ön-katmanın başına alındı.
