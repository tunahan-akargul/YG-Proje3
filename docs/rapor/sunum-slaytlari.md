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
- **Katman C:** AI Öneri Katmanı (Gemini Flash) — yalnızca **tavsiye**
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
- **Sağlayıcı:** Google Gemini API ücretsiz katmanı (`$0`, sağlayıcı soyutlamalı).
- **Veri Minimizasyonu (`NFR-09`):** Kimlik, takma ad, harf notu ve GNO **gönderilmez**. Hedef metni maskelenir.
- **İki Aşamalı Doğrulama:** Ön filtre → LLM JSON → Zod şema doğrulama → Kural motoru (`✅ / ⚠️ / ⛔`).
- **Halüsinasyon Engeli (`AC-05`):** Katalog dışı (`BIL999`) veya kural dışı ders `⛔` olarak kilitlenir, plana eklenemez.

---

## Slayt 7 — Kullanıcı Deneyimi ve Duyarlı Tasarım (`NFR-01`)
- Masaüstü (`1440 px`) sabit yan menü + Mobil (`360 px`) hamburger menü ve kart görünümü.
- 5 ekran: Pano, Akademik Geçmiş, Dönem Planı, AI Öneriler, Danışman (salt-okunur).
- AI Öneriler ekranında sabit etiket: **"AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez."**
- Kullanıcı kontrolü: **Tümüyle Kabul / Öğe Bazlı Düzenle / Tümüyle Reddet**.

---

## Slayt 8 — Canlı Demo Akışı
1. `ogr_bora` ile Akademik Geçmiş (GNO `1.28`, `FIZ101` FF→DC son not geçerli).
2. `ogr_cem` ile Dönem Planı: `FIZ102` → `KR-01 ENGEL`, taslak kaydet, sayfa yenile (`AC-01`).
3. `ogr_ada` ile AI Önerisi: gerekçe + kullanılan bilgiler + `⛔` kural engeli + düzenleyerek ekleme.
4. **AI Kesintisi Yedek Akışı (`AC-06`):** AI kapalıyken güvenli hata mesajı + manuel planlamaya devam.

---

## Slayt 9 — Test ve Kalite Sonuçları
- **Otomatik testler:** `npm test` — Sunucu (119+) + İstemci (7+) tümü **PASS**.
- **CI/CD:** GitHub Actions her PR'da `type-check`, Prisma generate ve tüm testleri çalıştırır.
- **AI Değerlendirme (`P3-17`):** İlgililik, açıklanabilirlik, halüsinasyon ve prompt enjeksiyonu sonuçları (P3-17 tamamlanınca nihai tablo eklenecek).

---

## Slayt 10 — Sınırlamalar ve Öğrenilenler
- Resmî OBS/kayıt sistemi yerine geçmez; planlama ve karar destek aracıdır.
- Ücretsiz AI katmanı kota sınırlarına sahiptir → günlük 20 istek limiti + manuel planlama yedeği.
- Deterministik kural motoru ile olasılıksal AI katmanını ayırmak güvenilirliği kritik ölçüde artırdı.

---

## Slayt 11 — Ekip Katkı Dağılımı
- **Tunahan Akargül:** Liderlik, CI, CRUD API, AI servisi, sürüm yönetimi.
- **Tarık Kılıç:** Analiz, gereksinimler, ER/Prisma şeması, kural motoru, danışman görünümü.
- **Ayşe Yurtseven:** Test stratejisi, kural kapsam testleri, erken test kaydı, AI değerlendirme & erişim testleri.
- **Oğuzhan İnce:** Wireframe/ekran akışı, Vue arayüzü (Layout, Geçmiş, Plan, AI Ekranı), kullanıcı & AI dokümantasyonu, rapor/sunum.

---

## Slayt 12 — Teşekkürler & Sorular
- Repo: `https://github.com/tunahan-akargul/YG-Proje3`
- Sorularınız?
