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

Sonuçlar `main` dalının son hâlinde (PR #24 sonrası) `npm test` ile doğrulanmıştır.

| Test grubu | Test sayısı | Sonuç |
|---|---:|---|
| Kural motoru | 7 | PASS |
| Sağlık kontrolü | 3 | PASS |
| Dönemler | 13 | PASS |
| Planlar | 8 | PASS |
| Plan kaydı / geri yükleme | 4 | PASS |
| Öğrenci akademik geçmiş özeti | 3 | PASS |
| Öğrenciler | 25 | PASS |
| **Sunucu toplamı** | **63** | **PASS** |
| İstemci (4 dosya: ana düzen, uygulama, akademik geçmiş, dönem planı) | 5 | PASS |
| **Genel toplam** | **68** | **PASS** |

> İlk sürümde 57 test yazılmıştı. Bu, akademik geçmiş ve plan kaydı ekranlarının eklendiği PR #24 öncesindeki bir kod durumuna aitti. Sayılar güncellenmiştir.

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

Aşağıdaki kurallar için otomatik test vardır (`server/src/rules/__tests__` ve `server/src/__tests__/planlar.test.ts`):

| Kural | Kontrol | Sonuç |
|---|---|---|
| KR-01 | Eksik ön koşul | PASS |
| KR-02 | AKTS üst sınırı | PASS |
| KR-03 | AKTS alt sınırı (uyarı) | PASS |
| KR-04 | Ders saati çakışması | PASS |
| KR-08 | Katalog dışı ders | PASS |
| KR-11 | Boş plan | PASS |

Ek senaryolar: geçersiz istek gövdesi (400), geçerli planın kesinleştirilebilmesi, ENGEL ihlalli planın 422 ile reddedilmesi, üst sınır parametresi değişince davranışın değişmesi.

**Testi bulunmayan kurallar:** KR-05 (açılma dönemi), KR-06 (geçilmiş ders tekrarı), KR-07 (mükerrer ders), KR-09 (AKTS eşiği), KR-10 (başarısız ders önceliği). Bunlar #18 kapsamında test edilecektir.

## 6. API ve Veritabanı Kontrolü

`GET /api/health`

Beklenen ve alınan yanıt:

`{"status":"ok","database":"up"}`

Sonuç: PASS

`GET /api/ogrenciler`

Beklenen: Öğrenci listesinin döndürülmesi.

Alınan: 6 öğrenci kaydı.

Sonuç: PASS

## 7. Yapılmayanlar ve sınırlamalar

Bu erken kayıtta aşağıdakiler **yapılmamıştır**. #19 bu nedenle açık kalır.

- Ekranlar (panel, akademik geçmiş, dönem planı) tarayıcıda elle test edilmemiştir.
- Plan doğrulama ve plan kaydetme uçları gerçek PostgreSQL üzerinde denenmemiştir.
- Öğrenci ekleme, güncelleme ve silme gerçek veri tabanında elle denenmemiştir. Yalnızca taklit (mock) Prisma ile otomatik test edilmiştir.
- Mobil ve masaüstü görünüm karşılaştırması yapılmamıştır.
- Ders, ön koşul ve ders kaydı API'si (#13) henüz yazılmadığı için test edilememiştir.
- Yapay zekâ öneri servisi henüz yazılmadığı için test edilememiştir.

## 8. Genel Değerlendirme

Sunucuda 63, istemcide 5 olmak üzere 68 otomatik testin tamamı başarılıdır. API ve veri tabanı bağlantısı doğrulanmıştır. Öğrenci listeleme gerçek veri tabanında elle kontrol edilmiştir.

Mevcut testlerde doğrulanmış bir hata tespit edilmemiştir. Bu sonuç yalnızca yukarıda listelenen kapsam için geçerlidir.

**Test sorumlusu:** Ayşe Yurtseven
**Rol:** Test / Kalite
