# Sözlük, Varsayımlar, Açık Sorular ve Risk Girdileri

> Analiz dokümanlarının ortak referansıdır. Varsayımlar ekip veya öğretim elemanı onayıyla "kesinleşti" durumuna geçer.
> **Sürüm:** 0.2

## 1. Sözlük

| Terim | Açıklama |
|-------|----------|
| **AKTS** | Avrupa Kredi Transfer Sistemi; dersin iş yükü kredisi. Bu projede dönem yükü AKTS ile ölçülür. |
| **GNO** | Genel Not Ortalaması (H-02 ile hesaplanır). |
| **Ön koşul** | Bir dersi almadan önce başarıyla tamamlanması gereken ders(ler). |
| **Sınamalı öğrenci** | Bu projede GNO < 2.00 olan öğrenci (kurgusal tanım). |
| **Plan** | Bir öğrencinin bir dönem için seçtiği ders listesi. Durumu TASLAK veya KESİNLEŞTİRİLDİ olur. |
| **Kesinleştirme** | ENGEL seviyesinde kural ihlali olmayan planın öğrenci tarafından son hâline getirilmesi. Resmî kayıt **değildir**. |
| **Kural motoru** | Planı AI kullanmadan, deterministik kurallarla (KR-xx) kontrol eden bileşen. |
| **ENGEL / UYARI** | Kural ihlali seviyeleri. ENGEL kesinleştirmeyi durdurur, UYARI yalnızca bilgilendirir. |
| **Aday ders** | Kural motoru ön filtresinden geçen, öğrencinin o dönem alabileceği ders. |
| **AI önerisi** | AI'ın ürettiği, gerekçeli ve tavsiye niteliğindeki ders/öğrenme önerisi. |
| **Halüsinasyon** | AI'ın katalogda olmayan bir dersi veya gerçek dışı bir bilgiyi üretmesi. |
| **Prompt enjeksiyonu** | Kullanıcı girdisine gömülü talimatlarla AI'ın kurallarını aşma girişimi. |
| **Veri minimizasyonu** | AI'a yalnızca görev için zorunlu verinin gönderilmesi. |
| **Takma ad** | Gerçek kimliği göstermeyen kullanıcı adı (ör. `ogr_ada`). |
| **MoSCoW** | Önceliklendirme yöntemi: Must / Should / Could / Won't. |
| **Seed** | Veri tabanına örnek verinin otomatik yüklenmesi. |

## 2. Varsayımlar

| ID | Varsayım | Etkisi | Doğrulayacak kişi | Durum |
|----|----------|--------|-------------------|-------|
| V-01 | Tek bir kurgusal bölüm (Bilgisayar Mühendisliği) ve tek bir müfredat kapsamdadır. | Katalog ve kurallar basit kalır | Lider / öğretim elemanı | Önerildi |
| V-02 | Planlama yapılan dönemden önceki dönemlerin notları kesinleşmiştir. Devam eden dönem hesaba katılmaz. | Ön koşul ve GNO hesabı basitleşir | Ekip | Önerildi |
| V-03 | Ders kataloğu seed ile gelir. Katalog yönetimi (FR-02 CRUD) danışman veya yönetici rolündeki kullanıcıya açıktır. | FR-02 yetki modeli | Lider | Önerildi |
| V-04 | MVP'de danışman öğrenci verisini değiştirmez (salt-okunur). Yorum ve onay "C" önceliğindedir. | Kapsam küçülür | Lider | Önerildi |
| V-05 | Giriş sistemi seed kullanıcılarla çalışan basit bir kullanıcı adı + parola girişidir. Kayıt ekranı ve parola sıfırlama kapsam dışıdır. | FR-11 kapsamı | Lider + Geliştirici | Önerildi |
| V-06 | AKTS sınırları ve not tablosu kurgusaldır ([akademik-kurallar.md](akademik-kurallar.md) §1). | Kurallar "örnek" olarak etiketlenir | — | Kesin (şartname gereği) |
| V-07 | Ders kontenjanı ve şube seçimi yoktur. Her dersin tek bir saat dilimi vardır. | KR-04 basitleşir | Ekip | Önerildi |
| V-08 | Bir dersin ön koşulu ile aynı dönemde alınması (eş koşul) yasaktır. | KR-01 davranışı | Ekip | Önerildi |
| V-09 | AI servisi sunucu tarafından çağrılır. İstemci AI sağlayıcısıyla doğrudan konuşmaz. | NFR-02 | Geliştirici | Önerildi |
| V-10 | Demo ve testlerde yalnızca `veri/` içindeki sentetik veriler kullanılır. | NFR-03 | — | Kesin |
| V-11 | Arayüz dili Türkçedir. | NFR-15 | — | Önerildi |

## 3. Açık sorular (karar bekleyenler)

| ID | Soru | Kime | Önerilen yanıt (analist) | Karar |
|----|------|------|--------------------------|-------|
| S-01 | Teknoloji yığını (frontend/backend/DB) ne olacak? | Lider + ekip | Ekibin en iyi bildiği yığın; ilişkisel DB zorunlu (PostgreSQL/MySQL/SQLite) | ✅ Vue 3 + Express 5 + PostgreSQL 17 / Prisma 7 (proje iskeleti, PR #1; bkz. kök `README.md`) |
| S-02 | AI yöntemi ve sağlayıcısı? Bütçe ne kadar? | Lider | Harici LLM API (küçük model) + `AI_PROVIDER` boşsa AI kapalı (`server/.env.example`); bütçe P3-05 risk planında | ⬜ |
| S-03 | Danışman rolü MVP'de olacak mı? | Lider | Evet, salt-okunur (FR-10 zorunlu ve demo açısından etkili) | ⬜ |
| S-04 | PWA bonusu hedefleniyor mu? | Lider / öğretim elemanı | Ancak MVP 3. hafta sonunda tamamsa | ⬜ |
| S-05 | Danışmanın katalog yönetimi mi, ayrı bir YÖNETİCİ rolü mü? | Ekip | Basitlik için danışman (V-03) | ⬜ |
| S-06 | Öğrenme önerileri (ders dışı) MVP'de gösterilecek mi? | Ekip | Evet (düşük maliyet, "öğrenme planı" ifadesini karşılar) | ⬜ |
| S-07 | PWA bonus yöntemi öğretim elemanınca ilan edildi mi? | Öğretim elemanı | — | ⬜ |

## 4. Risk girdileri (Lider'in P3-05 risk kaydı için)

| ID | Risk | Olasılık | Etki | Azaltım önerisi |
|----|------|----------|------|-----------------|
| R-01 | AI gerekçeleri hedefle ilgisiz veya yanlış | Orta | Yüksek (12 puanlık kriter) | Ön filtre + düşük sıcaklık + AI değerlendirme vaka seti (P3-17) ile prompt iyileştirme |
| R-02 | AI halüsinasyonu / kural dışı öneri | Orta | Yüksek | İki aşamalı doğrulama ([ai-tasarimi.md](ai-tasarimi.md) §2.1), KR-08 |
| R-03 | API anahtarının repoya sızması | Düşük | Çok yüksek | `.env` + `.gitignore` + pre-commit/gitleaks + PR incelemesi |
| R-04 | AI kotası veya maliyetinin aşılması | Düşük | Orta | Günlük sınır (NFR-08), küçük model, testte mock AI |
| R-05 | Demo sırasında AI servisinin veya internetin kesilmesi | Orta | Yüksek | Manuel akış (NFR-05) demo senaryosuna dahil; önceden kaydedilmiş öneri geçmişi gösterilebilir |
| R-06 | Kural motoru hataları (yanlış ENGEL/UYARI) | Orta | Yüksek | RT-01..RT-18 otomatik test, %80 kapsam |
| R-07 | Kapsam kayması (danışman onayı, PWA...) | Orta | Orta | MoSCoW, MVP listesi ([paydaslar-ve-senaryolar.md](paydaslar-ve-senaryolar.md) §6) |
| R-08 | Gerçek kişisel verinin kullanılması | Düşük | Yüksek | Yalnız sentetik seed; şemada PII alanı yok |
| R-09 | Bireysel katkının GitHub'da görünmemesi | Orta | Yüksek (15 puan/kişi) | Her iş issue'ya bağlı; PR'larda `Closes #id`; herkesin kod PR'ı olmalı |
| R-10 | Entegrasyon gecikmesi (2. hafta sonu) | Orta | Yüksek | API sözleşmesi erken sabitlenir; AI için mock servis |
