# Üye Bazlı Katkı Raporu ve Haftalık Durum Notları

> **Görev:** P3-23 (#44) · **Rol:** Lider (Tunahan Akargül)
> **Doğrulama ölçütü:** Her üyenin somut teknik katkısı gösterilebilir.
> **Veri kaynağı:** GitHub issue, commit ve PR kayıtları · **Durum tarihi:** 30.12.2026 (Hafta 4 sürüyor; teslimden önce son kez güncellenir)

"Birleşti" sütunu `main` dalındaki işi, "Açık PR" sütunu henüz birleşmemiş işi gösterir. Bu belgenin kendi güncelleme PR'ı tabloya yazılmaz.

## 1. Özet

| Üye | GitHub | Birleşen PR | Açık PR |
|-----|--------|-------------|---------|
| Tunahan Akargül (Lider) | `tunahan-akargul` | #1, #21, #22, #23, #27, #28, #29, #50, #51, #52, #53, #54, #55, #56, #57, #58, #59, #60, #61, #62 | — |
| Tarık Kılıç (Analist) | `TedT002` | #20, #48, #49 | — |
| Ayşe Yurtseven (Test/Kalite) | `ayseyurtseven` | #25, #26 | — (#30 birleştirilmeden kapandı) |
| Oğuzhan İnce (Dokümantasyon/Sunum) | `7Oguzhan7` | #24, #47 | — |

Satır sayısı bilerek yazılmamıştır: bağımlılık kilidi, sentetik veri ve belge satırları kod katkısını yanlış gösterir.

## 2. Üye bazında katkılar

### Tunahan Akargül
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Proje iskeleti (Vue 3, Express, Prisma, Docker) | PR #1, `70e0c7b` | Birleşti |
| CI ve `main` dal koruması | #10, PR #21 | Birleşti |
| MVP kapsamı, risk kaydı, AI sağlayıcı kararı | #6, #7, PR #22 | Birleşti |
| Öğrenci ve dönem CRUD API | #12, PR #23 | Birleşti |
| Ders, ön koşul ve ders kaydı CRUD API | #13, PR #28 | Birleşti |
| Kural motoru RT-01..RT-18 vaka testleri | #18, PR #27 | Birleşti |
| Erken test kaydının gerçek veri tabanı sonuçlarıyla genişletilmesi | #19, PR #29 | Birleşti |
| AI öneri servisi | #31, PR #50 | Birleşti |
| Giriş, oturum ve erişim kontrolü | #38, PR #51 | Birleşti |
| AI öneri geçmişi ve kullanıcı kararının kaydı | #34, PR #52 | Birleşti |
| AI çelişki, enjeksiyon ve güvenlik testleri | #35, #41, PR #54 | Birleşti |
| Uçtan uca kabul testleri ve FR/AC matrisi | #40, PR #55 | Birleşti |
| Kurulabilir uygulama ve çevrim dışı plan (bonus) | #46, PR #56 | Birleşti |
| AI değerlendirme vaka seti ve sonuçları | #36, PR #57 | Birleşti; kişi puanları bekleniyor |
| Varsayılan AI modeli ve yoğunlukta yeniden deneme | #36, PR #58 | Birleşti |
| Rapor, slayt ve demo senaryosunun güncellenmesi | #43, PR #59 | Birleşti |
| Katkı raporu ve risk durumu | #44, PR #53 | Birleşti |
| Sürüm notları ve teslim kontrol listesi | #45, PR #60 | Birleşti |
| Profil ekranı ve doğru dönemle açılış | #40, PR #61 | Birleşti |
| Arayüz düzeni, okunur etiketler ve pano özeti | #43, PR #62 | Birleşti |
| AI yoğunluğunda 4 denemeye kadar tekrar ve açık mesaj | #36, PR #62 | Birleşti |
| PR incelemesi (onay) | PR #24, #25, #47, #48, #49 | Tamam |

### Tarık Kılıç
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Paydaşlar, gereksinimler, akademik kurallar, AI tasarımı | #2, #3, #4, #17, PR #20 | Birleşti |
| ER diyagramı ve veri sözlüğü | #5, PR #20 | Birleşti |
| Prisma şeması, migration ve seed | #11, `9803780` | Birleşti |
| Kural motoru ve plan doğrulama ucu | #16, `13b325d` | Birleşti |
| AI çıktısının şema ve kural doğrulaması | #32, PR #48 | Birleşti |
| Danışman görünümü ve API uçları | #39, PR #49 | Birleşti |
| PR incelemesi (onay) | PR #22, #23 | Tamam |

### Ayşe Yurtseven
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Erken test raporu | #19, PR #25, `01cbfee` | Birleşti |
| Kural motoru kapsam testleri | #18, PR #26, `1602747` | Birleşti |
| Ders ve kayıt API uçları | #13, PR #30, `efe5692` | Birleştirilmeden kapandı (30.12.2026); aynı kapsam PR #28 ile birleşti, dal duruyor |

Ayşe Yurtseven'e atanan #13, #34, #35, #36, #40 ve #41 için birleşen çözüm Tunahan Akargül'ün PR'larındadır (#28, #52, #54, #55, #57, #58, #61, #62). #18 ve #19'da iki üyenin de katkısı vardır.

### Oğuzhan İnce
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Wireframe'ler ve ekran akışı | #8, `3edebfe` | Birleşti |
| Ana düzen, duyarlı menü ve yönlendirmeler | #9, `7d516a0` | Birleşti |
| Akademik geçmiş ekranı ve özet API ucu | #14, `cdf0d4c` | Birleşti |
| Dönem planı ekranı ve plan API uçları | #15, `d1b1018` | Birleşti |
| AI öneri ekranı | #33, PR #47 | Birleşti |
| AI akışı belgesi, README, kullanıcı kılavuzu, rapor ve sunum taslakları | #37, #42, #43, PR #47 | Birleşti |

## 3. Haftalık durum notları

### Hafta 1 — Analiz ve kavramsal tasarım (hedef 25.12.2026)
- **Yapılan:** #2–#10 kapandı (son kapanış 23.12.2026).
- **Engel:** Ekip üyelerinin GitHub erişimi ilk günlerde tamamlanmamıştı.

### Hafta 2 — Veri tabanı ve ana iş akışı (hedef 01.01.2027)
- **Yapılan:** #11–#19 kapandı (23.12.2026); hafta hedeften önce tamamlandı.
- **Risk:** Ders/kayıt API'si iki ayrı PR'da yazıldı (#28 ve #30). Aynı issue'da çalışmadan önce haberleşilmeli.

### Hafta 3 — AI entegrasyonu ve kalite (hedef 08.01.2027)
- **Yapılan:** #31–#35, #37 ve #38 kapandı (29.12.2026). Hafta 4'ten #39, #41 ve #42 de aynı gün kapandı.
- **Açık:** #36. Vakalar gerçek Gemini ile çalıştırıldı (PR #57); ilgililik ve açıklanabilirlik puanlarını bir ekip üyesi verecek.
- **Engel:** Gemini ücretsiz katmanı 30.12.2026'da sık sık yanıt vermedi. İlk model 18 isteğin 3'üne, yeni model 12'sine yanıt verdi. Model değişikliği ve tek yeniden deneme PR #58 ile birleşti.

### Hafta 4 — Doğrulama, dokümantasyon ve teslim (hedef 15.01.2027)
- **Yapılan:** #40 kabul testleri (PR #55) ve #46 PWA (PR #56) kapandı; profil ekranı (PR #61), arayüz iyileştirmesi ve AI yoğunluğunda ek denemeler (PR #62) birleşti (30.12.2026). Sürüm notları ve teslim listesi hazır (PR #60).
- **Sürüyor:** #36 kişi puanları, #43 rapor PDF'i ile sunum dosyası ve #44 son kontrol.
- **Yapılmadı:** #45 için süre ölçümlü temiz kurulum, sürüm etiketi, LMS teslimi, bireysel raporlar, akran değerlendirmeleri ve canlı demo.
- **Karar:** PR #30 `main` ile çakıştığı ve kapsamı PR #28'de olduğu için lider tarafından kapatıldı. Ayşe Yurtseven'in görüşü henüz alınmadı; gerekirse PR yeniden açılabilir.
- **Engel:** Google'ın AI servisi 30.12.2026'da yine yoğundu. PR #62'deki değişiklikle denenen 6 isteğin 6'sı yanıtlandı (2'si ek deneme sayesinde), en uzunu 14,8 sn sürdü. Demoda yedek akış hazır tutulmalı.
- **Düzeltilen:** kabul testlerinde bulunan profil ekranı eksiği (K-01) ve yanlış dönemle açılış (K-02) PR #61'de giderildi.
- _Hafta sürüyor (hedef 15.01.2027); teslimden önce sonuçlar eklenecek._

## 4. Haftalık kontrol soruları (30.12.2026)

| Soru | Yanıt |
|------|-------|
| Verilen iş gerçekten çalışıyor mu? | Evet. 41 uçtan uca test gerçek veri tabanında geçti (PR #55). Ana demo adımları arayüzde, gerçek AI önerisiyle denendi (PR #59). Temiz kurulum süresi ölçülmedi. |
| Geliştirici katkıları izlenebilir mi? | Evet; her üyenin kendi hesabından birleşmiş en az bir PR'ı ve kod katkısı var. |
| PR'lar onaylandı mı? | Kısmen. #22–#25 ve #47–#49 onaylı. #1, #20, #21, #26–#29 ve #50–#62 GitHub'da onay kaydı olmadan birleşti. |
| Riskler ve engeller kayıtlı mı? | Evet; [mvp-ve-riskler.md](mvp-ve-riskler.md) §3.2 ve bu belgenin §3 bölümü. |
