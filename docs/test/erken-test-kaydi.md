# Erken Test Kaydı — Proje 3

**Proje:** AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi  
**Test sorumlusu:** Ayşe Yurtseven (Test/Kalite)  
**Tarih:** 23.12.2026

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

| Test grubu | Test sayısı | Sonuç |
|---|---:|---|
| Kural motoru | 7 | PASS |
| Sağlık kontrolü | 3 | PASS |
| Dönemler | 13 | PASS |
| Planlar | 8 | PASS |
| Öğrenciler | 25 | PASS |
| İstemci | 1 | PASS |
| **Toplam** | **57** | **PASS** |

## 4. CRUD Testleri

Öğrenci işlemlerine yönelik otomatik API testlerinde aşağıdaki senaryolar başarılıdır:

| İşlem | Kontrol | Sonuç |
|---|---|---|
| Create | Öğrenci oluşturma | PASS |
| Read | Öğrenci listeleme | PASS |
| Update | Öğrenci bilgisi güncelleme | PASS |
| Delete | Öğrenci silme | PASS |

Not: CRUD otomatik testleri Vitest ve Supertest ile taklit edilmiş Prisma istemcisi kullanılarak çalıştırılmıştır.

Gerçek PostgreSQL üzerinde manuel olarak öğrenci listeleme işlemi de kontrol edilmiştir. 6 öğrenci kaydı başarıyla görüntülenmiştir.

## 5. Kural Doğrulama Testleri

- KR-01: Eksik ön koşul kontrolü — PASS
- KR-02: AKTS üst sınırı kontrolü — PASS
- KR-04: Ders saatleri çakışma kontrolü — PASS
- KR-08: Katalog dışı ders kontrolü — PASS
- Geçersiz istek gövdesi kontrolü — PASS
- Geçerli planın kesinleştirilebilir olması — PASS

## 6. API ve Veritabanı Kontrolü

`GET /api/health`

Beklenen ve alınan yanıt:

`{"status":"ok","database":"up"}`

Sonuç: PASS

`GET /api/ogrenciler`

Beklenen: Öğrenci listesinin döndürülmesi.

Alınan: 6 öğrenci kaydı.

Sonuç: PASS

## 7. Genel Değerlendirme

Gerçekleştirilen otomatik testlerde 57 testin tamamı başarılı olmuştur. API ve veritabanı bağlantısı doğrulanmıştır.

Manuel kontrollerde öğrenci listeleme işlemi başarılıdır. Öğrenci ekleme, güncelleme ve silme işlemleri otomatik API testleriyle doğrulanmış, gerçek veritabanı üzerinde ayrıca manuel olarak denenmemiştir.

Mevcut testlerde doğrulanmış bir hata tespit edilmemiştir.

**Test sorumlusu:** Ayşe Yurtseven  
**Rol:** Test / Kalite