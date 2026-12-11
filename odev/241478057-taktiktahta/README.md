# TaktikTahta

Futbol taktiklerini kısa, özgün kliplerle anlatan, Türkçe bir öğrenme uygulaması.
Soruya göre uygun klibi seçer; taktik tahtası animasyonu, açıklama, transkript ve
gecikme bilgisini gösterir. Ofsayt çizgisi, korner yayı ve kalecinin şut açısı
tahtada işaretlenir; boş alan klibinde koşu koridoru ve hedef bölge vurgulanır.
Kır saçlı kurgusal taktik hocası, tarayıcının yerleşik
Türkçe konuşma özelliğiyle seçilen taktiği otomatik anlatır; anlatım başlayınca
çizimdeki ağız ve ses dalgaları hareket eder. Ses kapatılabilir veya
tekrar dinlenebilir. Arayüzde 12 hazır soru örneği bulunur; her biri farklı taktik
klibine yönlendirilir. Harici video, servis veya API anahtarı olmadan çalışır.

## Kurulum ve çalıştırma (3 komut)

```bash
cd odev/241478057-taktiktahta
python src/server.py
```

Tarayıcıda `http://localhost:8000` adresini açın. İsteğe bağlı olarak `.env.example`
dosyasını `.env` olarak kopyalayıp `OPENROUTER_API_KEY` tanımlarsanız, yalnızca
belirsiz futbol sorularında OpenRouter/Qwen yönlendirmesi denenir. Anahtar asla
tarayıcıya gönderilmez; deterministik yönlendirici ve güvenli fallback anahtarsız da
çalışır.

## Kontroller

```bash
python -m unittest discover -s tests -v
python src/evaluate.py
python .github/scripts/evaluate_pr.py --dir odev/241478057-taktiktahta
```

`tests/golden_eval.json` en az 25 Türkçe sorgu içerir. Eval koşucusu Top-1 ve kategori
doğruluğunu, fallback güvenliğini ve p95 gecikmeyi ölçerek `eval_report.md` dosyasını
günceller.

## Demo

60–90 saniyelik demo video: *(teslim öncesi bağlantıyı ekleyin)*

## AI Ajan Beyanı

- **Kullanım:** Copilot SDK ajanı proje iskeleti, yönlendirici, arayüz ve testlerin
  geliştirilmesinde kullanıldı.
- **Ajanın hatası ve düzeltmesi:** İlk arayüz taslağında klip gösterilirken bekleme
  katmanı görünür kalıyordu; CSS `hidden` davranışı düzeltilip tarayıcıda tekrar test edildi.
- **Ajanın hatası ve düzeltmesi:** İlk `.env.example` önerisi Python tarafından
  otomatik yüklenmiyordu; yalnızca izin verilen ayarları okuyan yerel yükleyici eklendi.
- **Öğrencinin kendi yakalayıp düzelttiği hata:** Teslim etmeden önce kendi
  incelemenle bulduğun somut hatayı ve yaptığın düzeltmeyi buraya yaz.
