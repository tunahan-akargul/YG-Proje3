# Erken Test Kaydı — Proje 3

**Proje:** AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi  
**Test sorumlusu:** Ayşe Yurtseven (Test/Kalite)  
**Tarih:** 23.12.2026 (ilk kayıt: Ayşe Yurtseven; 2. sürüm: gerçek veri tabanı doğrulamasıyla genişletildi)

## 1. Test Ortamı

- İşletim sistemi: Windows
- Node.js: v26.15.1
- Docker: 29.10.2
- Docker Compose: v5.8.1
- Veritabanı: PostgreSQL 17
- Test aracı: Vitest

## 2. Test Ortamının Hazırlanması

- [x] Node.js kurulumu
- [x] Docker kurulumu
- [x] PostgreSQL başlatılması
- [x] Prisma migration işlemi
- [x] Örnek verilerin yüklenmesi

Seed sonucunda 9 dönem, 31 ders, 2 danışman, 6 öğrenci ve 78 ders kaydı oluşturulmuştur.

## 3. Otomatik Test Sonuçları

Sonuçlar #13 (ders/ön koşul/kayıt API) ve #18 (kural vakaları) PR'ları `main` ile birleştirildiğinde `npm test` ile alınmıştır.

| Test grubu | Test sayısı | Sonuç |
|---|---:|---|
| Kural motoru (birim) | 7 | PASS |
| Kural vakaları RT-01..RT-18 (#18) | 21 | PASS |
| Sağlık kontrolü | 3 | PASS |
| Dönemler | 13 | PASS |
| Planlar | 8 | PASS |
| Plan kaydı / geri yükleme | 4 | PASS |
| Öğrenci akademik geçmiş özeti | 3 | PASS |
| Öğrenciler | 25 | PASS |
| Dersler ve ön koşullar (#13) | 23 | PASS |
| Ders kayıtları (#13) | 12 | PASS |
| **Sunucu toplamı** | **119** | **PASS** |
| İstemci (4 dosya: ana düzen, uygulama, akademik geçmiş, dönem planı) | 5 | PASS |
| **Genel toplam** | **124** | **PASS** |

> İlk sürümde 57 test yazılmıştı. Bu, PR #24 öncesindeki bir kod durumuna aitti. Sayılar güncellenmiştir.
> Otomatik API testleri taklit (mock) Prisma kullanır; gerçek veri tabanı sonuçları §4–§6'dadır.

## 4. Gerçek veri tabanı üzerinde CRUD doğrulaması

**Ortam:** PostgreSQL 14 (yerel), `prisma migrate deploy` + `prisma db seed` ile kurulmuş geçici bir veri tabanı; API `tsx src/index.ts` ile ayağa kaldırılıp HTTP istekleriyle denendi. İş bitince veri tabanı silindi.
Seed sonucu: 9 dönem, 31 ders, 2 danışman, 6 öğrenci, 78 ders kaydı (PostgreSQL 17 hedefiyle uyumluluk bu denemede ayrıca sorun çıkarmadı; Docker ile 17 üzerinde tekrar denenmesi önerilir).

| Kaynak | Oluştur | Oku | Güncelle | Sil | Kısıt/hata durumları |
|---|---|---|---|---|---|
| Öğrenci | 201 | 200 | 200 | 204 (sonra GET → 404) | — |
| Dönem | 201 | — | 200 (tip değişince kod `2030-BAHAR` oldu) | 204 | — |
| Ders (#13) | 201 | 200 / 404 | 200 | 204 | aynı kod 409 · AKTS 99 → 400 · kaydı olan ders silme 409 |
| Ön koşul (#13) | 201 | 200 | — | 204 | kendi ön koşulu 400 · mükerrer 409 · **döngü 409** (BIL101 ← TST101 ← BIL101) |
| Ders kaydı (#13) | 201 | 200 | 200 (yalnız harf notu) | 204 | aynı ders+dönem 409 · olmayan ders 400 · başka öğrenci üzerinden erişim 404 |

## 5. Kural doğrulama: gerçek veri tabanında RT-01..RT-18

18 vakanın tamamı `POST /api/planlar/dogrula` ucuna gerçek veri tabanındaki öğrenci/ders/ön koşul verisiyle gönderildi. `toplam_akts`, `max_akts`, `kesinlestirilebilir` ve ihlal listesi (kural, seviye, ders, eksik ön koşul) beklenen sonuçla karşılaştırıldı.

**Sonuç: 18/18 PASS.** KR-01…KR-11'in her biri en az bir vakada tetiklendi (otomatik testte de doğrulanır).

| Kural | Vaka | Sonuç |
|---|---|---|
| KR-01 Ön koşul | RT-03, RT-04, RT-08, RT-15 | PASS |
| KR-02 Üst AKTS | RT-05 | PASS |
| KR-03 Alt AKTS (uyarı) | RT-10, RT-13, RT-14, RT-15, RT-17, RT-18 (sınır: RT-16 uyarı yok) | PASS |
| KR-04 Çakışma | RT-02, RT-10 | PASS |
| KR-05 Açılma dönemi | RT-11 | PASS |
| KR-06 Geçilmiş ders tekrarı | RT-07 | PASS |
| KR-07 Mükerrer ders | RT-12 | PASS |
| KR-08 Katalog dışı ders | RT-13 | PASS |
| KR-09 AKTS eşiği | RT-14 | PASS |
| KR-10 Kalınmış ders uyarısı | RT-06 | PASS |
| KR-11 Boş plan | RT-18 | PASS |

**Plan kaydet / geri yükle (OGR-001, 2027-BAHAR):**

| Adım | Beklenen | Alınan |
|---|---|---|
| TASLAK kaydet (RT-01 planı) | 200 | 200 |
| `GET /api/planlar` ile geri yükle | Aynı 4 ders, kontrol sonucu geçerli | `BIL302, BIL304, BIL308, BIL408` · 22/35 AKTS · ihlal yok |
| KESİNLEŞTİR (geçerli plan) | 200 | 200 |
| KESİNLEŞTİR (çakışmalı plan) | 422 | 422 |
| Akademik geçmiş özeti (OGR-001) | GNO 3,60 · 109 AKTS | GNO 3,6 · 109 AKTS · sınır 35 |

## 6. API ve Veri Tabanı Kontrolü

`GET /api/health` → `{"status":"ok","database":"up"}` — PASS
`GET /api/ogrenciler` → 6 seed öğrencisi — PASS

## 7. Bulunan hatalar

Bu turda **yeni bir hata bulunmadı**; açılacak hata issue'su yok. İzlenecek notlar (hata değil, bilinen kapsam):

- Kimlik doğrulama ve rol denetimi henüz yok (FR-11, P3-20). Tüm uçlar herkese açıktır; ders/dönem yönetimi yönetici rolüne bağlanacak.
- #13 issue metni "durum: tamamlandı/planlandı/devam" diyordu. Şemada ders kaydı yalnızca harf notu saklar; planlanan dersler `DonemPlani` ile tutulur (`/api/planlar`). Bu bilinçli tasarımdır (ER diyagramı).

## 8. Yapılmayanlar ve sınırlamalar

- Ekranlar (panel, akademik geçmiş, dönem planı) tarayıcıda elle test edilmemiştir; yalnızca istemci birim testleri (5) vardır.
- Mobil ve masaüstü görünüm karşılaştırması yapılmamıştır.
- Gerçek doğrulama PostgreSQL **14** üzerinde yapılmıştır; hedef sürüm 17'dir (Docker).
- Yapay zekâ öneri servisi henüz yazılmadığı için test edilememiştir (3. hafta).

## 9. Genel Değerlendirme

Sunucuda 119, istemcide 5 olmak üzere 124 otomatik test başarılıdır. CRUD (öğrenci, dönem, ders, ön koşul, ders kaydı) ve kural doğrulama (RT-01..RT-18, 18/18) gerçek veri tabanında ayrıca doğrulanmıştır. Plan kaydetme ve geri yükleme çalışmaktadır. Doğrulanmış bir hata yoktur; bu sonuç yukarıda listelenen kapsam için geçerlidir.

**Test sorumlusu:** Ayşe Yurtseven (ilk kayıt) · **2. sürüm:** Tunahan Akargül
**Rol:** Test / Kalite
