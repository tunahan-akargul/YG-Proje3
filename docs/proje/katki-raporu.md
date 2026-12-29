# Üye Bazlı Katkı Raporu ve Haftalık Durum Notları

> **Görev:** P3-23 (#44) · **Rol:** Lider (Tunahan Akargül)
> **Doğrulama ölçütü:** Her üyenin somut teknik katkısı gösterilebilir.
> **Veri kaynağı:** GitHub issue, commit ve PR kayıtları · **Durum tarihi:** 29.12.2026 (taslak; teslimden önce güncellenir)

"Birleşti" sütunu `main` dalındaki işi, "Açık PR" sütunu henüz onay bekleyen işi gösterir.

## 1. Özet

| Üye | GitHub | Birleşen PR | Açık PR |
|-----|--------|-------------|---------|
| Tunahan Akargül (Lider) | `tunahan-akargul` | #1, #21, #22, #23, #27, #28, #29 | #50, #51, #52 |
| Tarık Kılıç (Analist) | `TedT002` | #20 | #48, #49 |
| Ayşe Yurtseven (Test/Kalite) | `ayseyurtseven` | #25, #26 | #30 |
| Oğuzhan İnce (Dokümantasyon/Sunum) | `7Oguzhan7` | #24 | #47 |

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
| AI öneri servisi | #31, PR #50 | İncelemede |
| Giriş, oturum ve erişim kontrolü | #38, PR #51 | İncelemede |
| AI öneri geçmişi ve kullanıcı kararının kaydı | #34, PR #52 | İncelemede |
| PR incelemesi (onay) | PR #24, #25 | Tamam |

### Tarık Kılıç
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Paydaşlar, gereksinimler, akademik kurallar, AI tasarımı | #2, #3, #4, #17, PR #20 | Birleşti |
| ER diyagramı ve veri sözlüğü | #5, PR #20 | Birleşti |
| Prisma şeması, migration ve seed | #11, `9803780` | Birleşti |
| Kural motoru ve plan doğrulama ucu | #16, `13b325d` | Birleşti |
| AI çıktısının şema ve kural doğrulaması | #32, PR #48 | İncelemede |
| Danışman görünümü ve API uçları | #39, PR #49 | İncelemede |
| PR incelemesi (onay) | PR #22, #23 | Tamam |

### Ayşe Yurtseven
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Erken test raporu | #19, PR #25, `01cbfee` | Birleşti |
| Kural motoru kapsam testleri | #18, PR #26, `1602747` | Birleşti |
| Ders ve kayıt API uçları | #13, PR #30, `efe5692` | Açık; aynı kapsam PR #28 ile birleşti |

### Oğuzhan İnce
| Katkı | Kanıt | Durum |
|-------|-------|-------|
| Wireframe'ler ve ekran akışı | #8, `3edebfe` | Birleşti |
| Ana düzen, duyarlı menü ve yönlendirmeler | #9, `7d516a0` | Birleşti |
| Akademik geçmiş ekranı ve özet API ucu | #14, `cdf0d4c` | Birleşti |
| Dönem planı ekranı ve plan API uçları | #15, `d1b1018` | Birleşti |
| AI öneri ekranı | #33, PR #47 | İncelemede |
| AI akışı belgesi, README, kullanıcı kılavuzu, rapor ve sunum taslakları | #37, #42, #43, PR #47 | İncelemede |

## 3. Haftalık durum notları

### Hafta 1 — Analiz ve kavramsal tasarım (hedef 25.12.2026)
- **Yapılan:** #2–#10 kapandı (son kapanış 23.12.2026).
- **Engel:** Ekip üyelerinin GitHub erişimi ilk günlerde tamamlanmamıştı.

### Hafta 2 — Veri tabanı ve ana iş akışı (hedef 01.01.2027)
- **Yapılan:** #11–#19 kapandı (23.12.2026); hafta hedeften önce tamamlandı.
- **Risk:** Ders/kayıt API'si iki ayrı PR'da yazıldı (#28 ve #30). Aynı issue'da çalışmadan önce haberleşilmeli.

### Hafta 3 — AI entegrasyonu ve kalite (hedef 08.01.2027)
- **İncelemede:** #31, #32, #33, #34, #37, #38 (ve Hafta 4'ten #39, #42).
- **Açık PR'ı olmayan:** #35 çelişki testleri, #36 AI değerlendirme vakaları.
- **Engel:** PR'lar birbirine bağlı; birleştirme sırası #48 → #50 → #51 → #47 → #52. AI servisi gerçek bir anahtarla henüz denenmedi.

### Hafta 4 — Doğrulama, dokümantasyon ve teslim (hedef 15.01.2027)
- **Açık PR'ı olmayan:** #40 kabul matrisi, #41 güvenlik kontrol listesi, #45 teslim, #46 PWA (isteğe bağlı).
- _Teslimden önce tamamlanacak._

## 4. Haftalık kontrol soruları (29.12.2026)

| Soru | Yanıt |
|------|-------|
| Verilen iş gerçekten çalışıyor mu? | `main` üzerindeki işler CI'dan geçti. AI servisi, giriş ve öneri geçmişi, gerçek veri tabanıyla henüz denenmedi. |
| Geliştirici katkıları izlenebilir mi? | Evet; her üyenin kendi hesabından birleşmiş en az bir PR'ı var. |
| Riskler ve engeller kayıtlı mı? | Evet; [mvp-ve-riskler.md](mvp-ve-riskler.md) §3 ve bu belgenin §3 bölümü. |
