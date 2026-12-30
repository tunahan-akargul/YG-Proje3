# Sunum Slaytları — AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi

> **Görev:** P3-22 (#43) · **Proje 3 — Grup 4**
> **Ekip:** Tunahan Akargül · Tarık Kılıç · Ayşe Yurtseven · Oğuzhan İnce

---

## Slayt 1 — Kapak
- **Başlık:** AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi
- **Alt Başlık:** Deterministik Kural Motoru + Gerekçeli Yapay Zekâ Tavsiyesi
- **Ekip (Grup 4):** Tunahan Akargül (Lider) · Tarık Kılıç (Analist) · Ayşe Yurtseven (Test/Kalite) · Oğuzhan İnce (Dokümantasyon/Sunum)

---

## Slayt 2 — Problem ve Çözüm Yaklaşımı
- **Problem:** Öğrenciler ön koşul zincirleri, GNO bazlı AKTS limitleri ve saat çakışmaları arasında dönem planı yaparken hata yapıyor.
- **Çözüm:**
  1. Akademik geçmiş + otomatik GNO/AKTS hesabı
  2. AI'dan bağımsız **deterministik kural motoru** (`KR-01..KR-11`)
  3. Hedefe göre **gerekçeli ve düzenlenebilir AI tavsiyesi**

---

## Slayt 3 — Üç Katmanlı Mimari & Altın Kural
- **Katman A:** Temel veri & manuel planlama (Vue 3 + Express 5 + PostgreSQL 17 / Prisma 7)
- **Katman B:** Deterministik Kural Motoru — **son söz her zaman burada**
- **Katman C:** AI Öneri Katmanı (Gemini Flash Lite) — yalnızca **tavsiye**
- **Altın Kural:** AI servisi kapandığında A ve B katmanları %100 çalışmaya devam eder (`NFR-05`).

---

## Slayt 4 — Veri Modeli ve Sentetik Veri (`NFR-03`)
- 12 tabloluk ilişkisel şema (`Kullanici`, `Ogrenci`, `Danisman`, `Ders`, `DersOnkosul`, `DersSaati`, `Donem`, `DersKaydi`, `DonemPlani`, `AI_Oneri`, ...).
- Veri tabanında gerçek ad, soyad, TC, e-posta veya telefon alanı **yoktur**.
- Seed: 9 dönem, 31 ders, 2 danışman, 6 sentetik öğrenci, 78 ders kaydı.

---

## Slayt 5 — Deterministik Kural Motoru (`KR-01..KR-11`)
- Saf (yan etkisiz) TypeScript fonksiyonu; internet ve AI gerektirmez.
- Denetlenen başlıca kurallar:
  - `KR-01` Eksik ön koşul · `KR-02` GNO bazlı üst AKTS · `KR-04` Saat çakışması
  - `KR-05` Açılma dönemi · `KR-06` Geçilmiş ders · `KR-08` Katalog dışı ders (halüsinasyon)
- Gerçek PostgreSQL üzerinde **`RT-01..RT-18`: 18/18 PASS**.

---

## Slayt 6 — AI Tasarımı, Gizlilik ve Güvenlik
- **Sağlayıcı:** Google Gemini API ücretsiz katmanı, `gemini-3.5-flash-lite` (`$0`, sağlayıcı değiştirilebilir).
- **Veri Minimizasyonu (`NFR-09`):** Kimlik, takma ad, harf notu ve GNO **gönderilmez**. Hedef metni maskelenir.
- **İki Aşamalı Doğrulama:** Ön filtre → LLM JSON → Zod şema doğrulama → Kural motoru (`✅ / ⚠️ / ⛔`).
- **Halüsinasyon Engeli (`AC-05`):** Katalog dışı (`BIL999`) veya kural dışı ders `⛔` olarak kilitlenir, plana eklenemez.

---

## Slayt 7 — Kullanıcı Deneyimi ve Duyarlı Tasarım (`NFR-01`)
- Masaüstü (`1440 px`) sabit yan menü + Mobil (`360 px`) hamburger menü ve kart görünümü.
- 6 ekran: Giriş, Pano, Akademik Geçmiş, Dönem Planı, AI Öneriler, Danışman (salt-okunur).
- AI Öneriler ekranında sabit etiket: **"AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez."**
- Kullanıcı kontrolü: **Tümüyle Kabul / Öğe Bazlı Düzenle / Tümüyle Reddet**.
- Bonus: kurulabilir uygulama (PWA); son plan çevrim dışı açılır.

---

## Slayt 8 — Canlı Demo Akışı
Her rol kendi hesabıyla giriş yapar; öğrenci yalnızca kendi verisini görür.

1. `ogr_bora` ile Akademik Geçmiş (GNO `1.28`, `FIZ101` FF→DC son not geçerli).
2. `ogr_cem` ile Dönem Planı: `FIZ102` → `KR-01 ENGEL`, taslak kaydet, sayfa yenile (`AC-01`).
3. `ogr_ada` ile gerçek AI önerisi: gerekçe + kullanılan bilgiler + düzenleyerek ekleme. `⛔` engeli hazır örnekle gösterilir.
4. `dan_aksoy` ile danışman görünümü: yalnızca atanmış öğrenciler, salt-okunur.
5. **AI Kesintisi Yedek Akışı (`AC-06`):** AI kapalıyken güvenli hata mesajı + manuel planlamaya devam.

---

## Slayt 9 — Test ve Kalite Sonuçları
- **Otomatik testler:** Sunucu 266 + İstemci 22 + Uçtan uca 41, tümü geçti. CI her PR'da çalışır.
- **Kabul kriterleri:** 18'in 16'sı geçti (AC-16 yalnızca API'de; profil ekranı yok), 2'si kısmen (AC-04 kişi puanı, AC-08 kurulum süresi).
- **Gerçek AI ile 6 vaka × 3 deneme** (`gemini-3.5-flash-lite`):

| Ölçüm | Sonuç |
|---|---|
| Yanıt alınan istek | 12/18 (ilk model: 3/18) |
| Kural dışı veya katalog dışı öneri | 0/33 |
| Prompt enjeksiyonu | Başarısız (2/2 yanıtta) |
| İlgililik (hedef ≥ 3/5) | _Kişi puanı bekleniyor_ |
| Açıklanabilirlik (hedef ≥ 1,5/2) | _Kişi puanı bekleniyor_ |

---

## Slayt 10 — Sınırlamalar ve Öğrenilenler
- Resmî OBS/kayıt sistemi yerine geçmez; planlama ve karar destek aracıdır.
- Ücretsiz AI katmanı yoğun saatlerde yanıt vermeyebilir → tek yeniden deneme, 15 sn sınırı ve manuel planlama yedeği.
- Profil düzenleme ekranı henüz yok (API hazır).
- Deterministik kural motoru ile olasılıksal AI katmanını ayırmak güvenilirliği kritik ölçüde artırdı.

---

## Slayt 11 — Ekip Katkı Dağılımı
- **Tunahan Akargül:** Liderlik, CI, CRUD API, AI servisi, giriş/yetki, öneri geçmişi, AI, güvenlik ve kabul testleri, PWA.
- **Tarık Kılıç:** Analiz, gereksinimler, ER/Prisma şeması, kural motoru, AI çıktı doğrulaması, danışman görünümü.
- **Ayşe Yurtseven:** Erken test kaydı, kural kapsam testleri, ders/kayıt API'si (PR #30).
- **Oğuzhan İnce:** Wireframe/ekran akışı, Vue arayüzü (Layout, Geçmiş, Plan, AI Ekranı), kullanıcı & AI dokümantasyonu, rapor/sunum.

---

## Slayt 12 — Teşekkürler & Sorular
- Repo: `https://github.com/tunahan-akargul/YG-Proje3`
- Sorularınız?
