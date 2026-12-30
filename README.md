# AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi

**Proje 3 — Grup 4.** Öğrencinin akademik geçmişini, hedeflerini ve dönem ders planını yönetebildiği; yapay zekâdan **gerekçeli, açıklanabilir ve düzenlenebilir** öneriler alabildiği, tüm ön koşul ve AKTS kurallarının ise yapay zekâdan bağımsız **deterministik bir kural motoruyla** denetlendiği web uygulaması.

> ⚠️ **Önemli Uyarı:** Yapay zekâ önerileri yalnızca **tavsiye niteliğindedir**; resmî akademik danışmanlık kararının veya öğrenci bilgi sistemindeki resmî ders kaydının yerine geçmez. Ön koşul, AKTS sınırı ve ders saati çakışma kuralları AI'dan tamamen bağımsız deterministik kural motoru tarafından uygulanır (`NFR-04`, `NFR-05`).

---

## Özellikler

- **Kurulabilir Uygulama (PWA):** Tarayıcıdan yüklenebilir; bağlantı yokken son yüklenen dönem planı salt-okunur açılır ([ayrıntı](docs/pwa.md)).
- **Öğrenci Panosu ve Duyarlı Arayüz (`NFR-01`):** Masaüstü (`1440px`), tablet (`768px`) ve mobil (`360px`) uyumlu ana düzen, yan/hamburger menü ve erişilebilir formlar.
- **Profil (`FR-01`):** Öğrenci takma adını, sınıfını, akademik hedefini ve ilgi alanlarını düzenler; GNO ve AKTS kayıtlardan hesaplanır.
- **Akademik Geçmiş (`FR-03`):** Dönem dönem tamamlanan/kalınan dersler, tekrar alınan derslerde **son not geçerli** kuralı (`H-01`), otomatik hesaplanan GNO, tamamlanan AKTS, dönem AKTS üst sınırı ve ayrı bölümde planlanan dersler.
- **Dönem Planı ve Manuel Planlama (`FR-04`, `NFR-05`):** Ders kataloğundan arama/filtreleme, ders ekleme/çıkarma, taslak kaydetme (`TASLAK`) ve kesinleştirme (`KESINLESTIRILDI`). Sayfa yenilendiğinde plan veri tabanından geri yüklenir (`AC-01`). **AI servisi kapalıyken de eksiksiz çalışır.**
- **Deterministik Kural Motoru (`FR-05`):** `KR-01..KR-11` kuralları (ön koşul, üst/alt AKTS sınırı, ders saati çakışması, açılma dönemi, geçilmiş ders tekrarı, mükerrer ders, katalog dışı ders, asgari AKTS eşiği, kalınmış ders önceliği, boş plan). `ENGEL` varken plan kesinleştirilemez (`422`).
- **AI Öneri Katmanı (`FR-06..FR-09`):** Google Gemini API (ücretsiz katman, Flash sınıfı model) ile serbest metin hedefe dayalı gerekçeli ders ve öğrenme önerileri; iki aşamalı kural doğrulama (`✅ / ⚠️ / ⛔`), "Bu öneride kullanılan bilgiler" açıklanabilirliği, Tümüyle Kabul / Düzenle / Reddet kararları ve güvenli hata akışı.
- **Danışman Görünümü (`FR-10`):** Danışmanın yalnızca kendisine atanmış öğrencilerin geçmişini, planını ve kural durumunu **salt-okunur** izlemesi.

---

## Mimari Özet

```text
┌────────────────────────┐    ┌───────────────────────────┐    ┌──────────────────────────┐
│ A. Temel Veri & Plan   │    │ B. KURAL MOTORU (AI'sız)  │    │ C. AI ÖNERİ KATMANI      │
│ Vue 3 + Express 5 +    │───▶│ Deterministik (KR-01..11) │◀───│ Gemini API (TAVSİYE)     │
│ PostgreSQL 17 / Prisma │    │ SON SÖZ bu katmandadır    │    │ Zod + Kural doğrulamalı  │
└────────────────────────┘    └───────────────────────────┘    └──────────────────────────┘
```

| Katman | Teknoloji |
|---|---|
| Ön yüz (`client/`) | Vue 3, TypeScript, Vite, Vue Router, Pinia |
| Arka yüz (`server/`) | Node.js 22.18+, Express 5, TypeScript, Zod |
| Veri tabanı | PostgreSQL 17 (Docker), Prisma ORM 7 |
| Test | Vitest, Supertest, Vue Test Utils |
| Yapay zekâ | Google Gemini API (ücretsiz katman, sağlayıcı soyutlamalı) |

---

## Hızlı Kurulum (Temiz Ortam — `AC-08`, `NFR-13`)

**Gereksinimler:** Node.js `22.18+`, Docker Desktop, Git.

```bash
git clone https://github.com/tunahan-akargul/YG-Proje3.git
cd YG-Proje3
cp server/.env.example server/.env
npm install
npm run db:up && npm run db:migrate && npm run db:seed
npm run dev
```

Uygulama adresleri:
- **Web Arayüzü:** `http://localhost:5173`
- **API Sunucusu:** `http://localhost:3000/api/health`

> Docker kullanamıyorsanız `server/.env` içindeki `DATABASE_URL` değerini herhangi bir PostgreSQL 14+ / 17 bağlantı adresine (ör. Neon) yönlendirebilirsiniz.

### AI Anahtarı Olmadan Çalıştırma (`NFR-05`, `AC-06`)

`server/.env` içinde `AI_PROVIDER` ve `AI_API_KEY` değerlerini **boş bırakmanız** yeterlidir. Uygulama API anahtarı olmadan hatasız başlar; akademik geçmiş, deterministik kural denetimi ve manuel dönem planlama tüm işlevleriyle çalışır. AI Öneriler ekranında ise kullanıcıya güvenli bir bilgi/hata mesajı gösterilir ve manuel planlamaya yönlendirilir.

---

## Sentetik Seed Kullanıcıları (`NFR-03`)

`npm run db:seed` komutu `docs/analiz/veri/*.json` dosyalarından **tamamen sentetik** 9 dönem, 31 ders, 2 danışman, 6 öğrenci ve 78 ders kaydı yükler. Repoda gerçek öğrenci verisi veya sabit parola **bulunmaz** (`NFR-02`, `NFR-03`).

| Kullanıcı Adı | Rol | Sınıf | Profil Özeti (GNO / AKTS / Üst Sınır) |
|---|---|---:|---|
| `ogr_ada` | `OGRENCI` | 3 | Yapay zekâ ve yüksek lisans hedefi (`3.60` / `109` / `35 AKTS`) |
| `ogr_bora` | `OGRENCI` | 2 | Sınamalı öğrenci, tekrar dersi `FIZ101` (`1.28` / `41` / `24 AKTS`) |
| `ogr_cem` | `OGRENCI` | 1 | `FIZ101=FF` (ön koşul testi için ideal) (`2.19` / `19` / `30 AKTS`) |
| `ogr_deniz` | `OGRENCI` | 4 | Full-stack web geliştirme hedefi (`2.71` / `139` / `30 AKTS`) |
| `ogr_ece` | `OGRENCI` | 2 | Veri bilimi hedefi, `MAT201=FF` (`2.13` / `65` / `30 AKTS`) |
| `ogr_fikret` | `OGRENCI` | 1 | Henüz ders kaydı yok — boş geçmiş testi (`—` / `0` / `30 AKTS`) |
| `dan_aksoy` | `DANISMAN` | — | Atanmış öğrenciler: `ogr_ada`, `ogr_bora`, `ogr_ece` |
| `dan_bilgin` | `DANISMAN` | — | Atanmış öğrenciler: `ogr_cem`, `ogr_deniz`, `ogr_fikret` |

**Seed parolası:** `server/.env` içine en az 12 karakterlik kendi `SEED_PAROLA` değerinizi yazabilirsiniz. Boş bırakılırsa `npm run db:seed` çalıştırıldığında tek seferlik rastgele bir parola üretilip konsola (`stderr`) yazdırılır.

---

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` | API (`:3000`) ve Web (`:5173`) sunucularını birlikte başlatır |
| `npm test` | Sunucu ve istemci otomatik testlerini çalıştırır |
| `npm run test:e2e` | Kabul testlerini ayrı bir `proje3_e2e` veri tabanında çalıştırır |
| `npm run type-check` | TypeScript (`server` + `client`) tip denetimi |
| `npm run build` | Sunucu ve istemci üretim derlemesi |
| `npm run db:up` / `db:down` | PostgreSQL Docker konteynerini başlatır / durdurur |
| `npm run db:migrate` | Prisma migration'larını uygular |
| `npm run db:seed` | Sentetik örnek veriyi yükler (idempotent) |
| `npm run db:studio` | Prisma Studio ile veri tabanını görüntüler |

---

## AI Sınırlamaları ve Gizlilik

1. **Tavsiye niteliği:** AI çıktısı bağlayıcı değildir; nihai karar öğrencide, resmî onay ise gerçek akademik danışmandadır.
2. **Veri minimizasyonu (`NFR-09`):** AI servisine öğrenci ID'si, takma ad, danışman, harf notu ve GNO **gönderilmez**. Hedef metnindeki e-posta/telefon/11 haneli sayı kalıpları maskelenir.
3. **Ücretsiz katman koşulları:** Google Gemini API ücretsiz katmanında hız/kota sınırları vardır ve gönderilen veri sağlayıcı politikası gereği ürün geliştirmede kullanılabilir; bu yüzden sistem yalnızca sentetik ve asgari veri ile kullanılır.
4. **Halüsinasyon koruması (`NFR-04`):** AI katalog dışı veya ön koşulu eksik ders önerse bile deterministik kural motoru tarafından `⛔` olarak işaretlenir ve plana eklenmesi engellenir.

---

## Ekip ve Belgeler

| Üye | GitHub | Esas Rol |
|---|---|---|
| Tunahan Akargül | `tunahan-akargul` | Lider |
| Tarık Kılıç | `TedT002` | Analist |
| Ayşe Yurtseven | `ayseyurtseven` | Test / Kalite |
| Oğuzhan İnce | `7Oguzhan7` | Dokümantasyon / Sunum |

- **Kullanıcı Kılavuzu:** [docs/kullanici-kilavuzu.md](docs/kullanici-kilavuzu.md)
- **AI Teknik Akışı:** [docs/ai-akisi.md](docs/ai-akisi.md)
- **Wireframe & Ekran Akışı:** [docs/tasarim/wireframes/README.md](docs/tasarim/wireframes/README.md)
- **Grup Raporu, Sunum ve Demo Senaryosu:** [docs/rapor/](docs/rapor/)
- **Katkı Kuralları:** [CONTRIBUTING.md](CONTRIBUTING.md)
