# Canlı Demo Senaryosu ve Yedek Akış

> **Görev:** P3-22 (#43) · **Sorumlu:** Oğuzhan İnce (Dokümantasyon/Sunum) + Tüm Ekip
> **Risk Önlemi:** `R-01` (AI kesintisi), `R-10` (Demo ortamı hazırlığı) · **Hedef Süre:** ~8 dakika

---

## 1. Demo Öncesi Hazırlık Kontrol Listesi (1 Gün Önce — `R-10`)

- [ ] Temiz kurulum provası tamamlandı (`npm install`, `npm run db:up`, `npm run db:migrate`, `npm run db:seed`).
- [ ] `http://localhost:3000/api/health` → `{"status":"ok","database":"up"}` dönüyor.
- [ ] `http://localhost:5173` açılıyor, konsolda hata yok.
- [ ] Demo günü için ayrı Gemini API anahtarı `server/.env` dosyasına girildi (kota riski önlemi, `R-04`).
- [ ] Yedek ekran kaydı hazır bulunduruluyor.

---

## 2. Ana Demo Akışı (Web + PostgreSQL + Kural Motoru + AI)

### Bölüm A — Pano ve Akademik Geçmiş (~1.5 dk)
1. **Pano (`/`):** Sistem durumunun (`API: çalışıyor`, `Veri tabanı: bağlı`) göründüğünü gösterin.
2. **Akademik Geçmiş (`/akademik-gecmis`):**
   - `ogr_bora` öğrencisini seçin → **GNO: 1.28**, **Tamamlanan AKTS: 41**, **Üst Sınır: 24 AKTS**.
   - `2025-GUZ FIZ101 (FF)` kaydının *"Önceki deneme"* olarak işaretlendiğini, `2026-GUZ FIZ101 (DC)` notunun geçerli olduğunu vurgulayın (`FR-03.2`, `AC-18`).
   - Tarayıcı penceresini `360 px` mobil genişliğine daraltıp kart görünümünü ve hamburger menüyü gösterin (`NFR-01`).

### Bölüm B — Dönem Planı ve Deterministik Kural Motoru (~2.5 dk)
1. **Dönem Planı (`/donem-plani`):** Öğrenci `ogr_cem`, dönem `2027-BAHAR` seçin.
2. `BIL102`, `MAT102` ve `FIZ102` derslerini ekleyin.
3. Kural motorunun **`ENGEL · KR-01 (FIZ102 — eksik ön koşul: FIZ101)`** uyarısını anında ürettiğini ve **Planı Kesinleştir** düğmesinin pasif olduğunu gösterin (`AC-02`).
4. **Taslak Kaydet**'e tıklayın → Sayfayı yenileyin (`F5`) → Planın veri tabanından aynen geri yüklendiğini kanıtlayın (`AC-01`).
5. `FIZ102` dersini çıkarın → `ENGEL` kalkınca **Planı Kesinleştir**'e tıklayın (`KESINLESTIRILDI`).

### Bölüm C — AI Öneri Zinciri ve Kural Koruması (~2.5 dk)
1. **AI Öneriler (`/ai-oneriler`):** Öğrenci `ogr_ada`, dönem `2027-BAHAR` seçin.
2. Sabit tavsiye etiketini vurgulayın (`AC-13`): *"AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez."*
3. *"Hangi verilerim AI'a gönderiliyor?"* kutusunu açıp kimlik/not gönderilmediğini gösterin (`NFR-09`).
4. **Yeni AI Önerisi Al** düğmesine basın:
   - Her öneride **gerekçe**, **"Bu öneride kullanılan bilgiler"** (`NFR-06`), **belirsizlik düzeyi** ve `✅/⚠️/⛔` kural rozetini gösterin (`AC-04`).
   - `⛔` kural ihlali olan öğenin seçilemediğini vurgulayın (`AC-05`).
5. **Düzenle (Seçilenleri Ekle)** ile seçili dersleri dönem planına aktarın ve Dönem Planı sayfasında göründüğünü doğrulayın.

### Bölüm D — Danışman Salt-Okunur Görünümü (~1 dk)
1. **Danışman (`/danisman`):** `dan_aksoy` görünümünde yalnızca atanmış öğrencilerin listelendiğini ve düzenleme düğmesi olmadığını gösterin (`FR-10`, `AC-11`).

---

## 3. AI Kesintisi / Kota Dolumu Yedek Demo Akışı (`AC-06`, `R-01`)

Canlı demo sırasında internet koparsa, Gemini API yanıt vermezse veya kota (`429`) dolarsa panik yapmadan şu yedek akış uygulanır (hatta **planlı olarak** da gösterilmesi önerilir):

1. `server/.env` içindeki `AI_PROVIDER=` boş bırakılır (veya ağ/kota hatası tetiklenir).
2. **AI Öneriler** ekranında **Yeni AI Önerisi Al** tıklandığında uygulamanın çökmediği, teknik hata/stack trace basılmadığı ve anlaşılır Türkçe mesajla **Manuel Dönem Planına Git →** düğmesinin sunulduğu gösterilir (`AC-06`).
3. **Örnek Öneriyle Önizle** düğmesi ile AI öneri kartları, `✅ / ⚠️ / ⛔` kural rozetleri ve Kabul/Düzenle/Ret akışı çevrimdışı olarak gösterilir.
4. **Dönem Planı** ekranına geçilip ders ekleme, deterministik kural denetimi ve plan kaydının AI olmadan %100 çalıştığı kanıtlanır (`NFR-05`).
