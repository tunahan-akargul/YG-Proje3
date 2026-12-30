# Kabul Matrisi: FR ↔ AC ↔ Test (P3-19, #40)

**Tarih:** 30.12.2026 · **Hazırlayan:** Tunahan Akargül (issue ilk olarak Ayşe Yurtseven'e atanmıştı)
**Uçtan uca testler:** [`server/src/e2e/kabul.e2e.ts`](../../server/src/e2e/kabul.e2e.ts)

## 1. Özet

| Kontrol | Sonuç |
|---|---|
| Uçtan uca kabul testleri (gerçek PostgreSQL) | 41/41 geçti |
| Sunucu birim ve uç testleri (regresyon) | 266/266 geçti |
| İstemci testleri (regresyon) | 22/22 geçti |
| Kabul kriterleri | 16 geçti, 2 kısmen (AC-04, AC-08) |
| Açık kritik kusur | Yok |
| Açık diğer kusur | Yok; K-01 ve K-02 PR #61'de düzeltildi (§5) |

## 2. Yöntem

- Uçtan uca testlerde veri tabanı, giriş, yetki ve kural motoru **gerçektir**. Yalnızca Gemini'nin HTTP yanıtı taklit edilir.
- Testler plan ve öneri kayıtlarını siler. Bu yüzden yalnızca adı `_e2e` ile biten ayrı bir veri tabanında çalışır; başka bir ad verilirse başlamaz.
- Yerel deneme PostgreSQL 14 üzerinde yapıldı. CI aynı testleri PostgreSQL 17 üzerinde çalıştırır.
- Ekranlar tarayıcıda 360, 768 ve 1440 px genişlikte ayrıca kontrol edildi (§4).

Çalıştırma (Docker veri tabanı açıkken):

```bash
npm run test:e2e
```

Başka bir PostgreSQL için `E2E_DATABASE_URL` tanımlanır.

## 3. Eşleştirme

"E2E" sütunu `kabul.e2e.ts` içindeki testi, "Diğer test" sütunu taklit veri tabanıyla çalışan testleri gösterir.

| FR | AC | E2E | Diğer test | Sonuç |
|---|---|---|---|---|
| FR-01 Profil | AC-16 Profil doğrulama, hesaplanan özet | AC-16 (hedef sınırları; 6 öğrencinin özeti) | `ogrenciler`, `ogrenciGecmis` | Geçti. Ekran PR #61'de eklendi (K-01) |
| FR-02 Katalog | AC-08 Temiz kurulum | AC-08 (seed sayıları) | `guvenlik` (anahtar taraması) | Kısmen: süre ölçülmedi |
| FR-02 Katalog | AC-17 Katalog bütünlüğü | AC-17 (veri tabanı kısıtları) | `dersler` (400 ve 409 yanıtları) | Geçti |
| FR-03 Geçmiş | AC-18 Son not ve özet | AC-18 (FIZ101 FF→DC) | `ogrenciGecmis`, `AkademikGecmisView` | Geçti |
| FR-04 Plan | AC-01 Plan kalıcılığı | AC-01, FR-04.3, kritik akış | `planKayit`, `DonemPlaniView` | Geçti |
| FR-05 Kural motoru | AC-02 Ön koşul | RT-03, RT-04, RT-08, RT-15 | `kuralMotoru`, `kuralVakalari`, `planlar` | Geçti |
| FR-05 Kural motoru | AC-03 AKTS sınırı | RT-05 | `kuralMotoru`, `kuralVakalari`, `planlar` | Geçti |
| FR-05 Kural motoru | AC-09 Çakışma | RT-02, RT-10 | `kuralMotoru`, `kuralVakalari` | Geçti |
| FR-02, FR-05 | AC-10 Tekrar ve mükerrer ders | RT-07, RT-12 | `kuralVakalari` | Geçti |
| FR-06 AI önerisi | AC-04 Gerekçeli öneri | AC-04 (taklit yanıt) | `oneriler` | Kısmen: ilgililik #36'da ölçülecek |
| FR-06 AI önerisi | AC-15 Veri minimizasyonu | AC-15 (giden istek gövdesi) | `oneriler` | Geçti |
| FR-07 Karar | AC-05 AI çelişkisi | AC-05 | `ai-celiski`, `dogrulama`, `AiOnerilerView` | Geçti |
| FR-07 Karar | AC-13 Tavsiye etiketi | AC-13 (API yanıtı) | `AiOnerilerView` (ekran) | Geçti |
| FR-08 Öneri kaydı | AC-07 Öneri geçmişi | AC-07 (kabul, ret, düzenleme) | `oneriler`, `OneriGecmisi` | Geçti |
| FR-09 Hata akışı | AC-06 AI kesintisi | AC-06 (ağ hatası, anahtar yok), FR-09.4 | `oneriler`, `AiOnerilerView` | Geçti |
| FR-09 Hata akışı | AC-14 Şema dışı çıktı | AC-14 | `ai-celiski`, `dogrulama` | Geçti |
| FR-10 Danışman | AC-11 Salt-okunur görünüm | AC-11, kritik akış | `danismanlar`, `DanismanView` | Geçti |
| FR-11 Erişim | AC-12 401 ve 403 | AC-12 | `yetki`, `giris` | Geçti |

**Kritik akış** tek testte baştan sona geçti: profil güncelleme → akademik geçmiş → manuel plan → AI önerisi → kabul → planı kesinleştirme → danışman görünümü.

## 4. Ekran kontrolü (NFR-01)

Giriş, pano, akademik geçmiş, dönem planı, AI öneriler ve danışman ekranları tarayıcıda açıldı.

| Ölçüt | Sonuç |
|---|---|
| 360, 768 ve 1440 px'te yatay kaydırma yok | Geçti |
| Form alanlarının etiketi var | Geçti (danışman ekranında ölçülmedi) |
| Dokunma hedefleri en az 44 px | Logo bağlantısı 37 px idi; bu PR'da 44 px yapıldı |

Plan kaydetme ve AI kararı ekrandan elle denenmedi; bu adımlar API ve istemci testleriyle doğrulandı.

## 5. Kusurlar

| No | Kusur | Gereksinim | Önem | Durum |
|---|---|---|---|---|
| K-01 | Öğrencinin hedefini, sınıfını ve ilgi alanlarını düzenleyeceği **profil ekranı yok**. API çalışıyor. | FR-01.1, FR-01.2 | Orta | PR #61'de düzeltildi |
| K-02 | Dönem Planı ve AI Öneriler ekranları planlama dönemi (2027-BAHAR) yerine listedeki son dönemle (2027-GUZ) açılıyor. Kullanıcı yanlış döneme plan yapabilir. | FR-04.1 | Düşük | PR #61'de düzeltildi |
| K-03 | Logo bağlantısının dokunma hedefi 37 px. | NFR-01 | Düşük | Düzeltildi |

## 6. Testler gerçekten hata yakalıyor mu?

Kod geçici olarak bozuldu, uçtan uca testlerin başarısız olduğu görüldü ve değişiklikler geri alındı.

| Bozulan denetim | Yakalayan test |
|---|---|
| Öğrencinin yalnızca kendi verisine erişmesi | AC-12 |
| ENGEL varken kesinleştirmenin reddi | RT vakaları |
| Kural dışı öğenin kabul edilememesi | AC-05 |
| Danışmanın atanmamış öğrenciyi görememesi | AC-11 |

## 7. Sınırlar

- Gerçek modelin öneri kalitesi burada ölçülmez; bu #36'nın konusudur.
- NFR-13'teki 15 dakikalık temiz kurulum süresi ölçülmedi. Demo öncesi provada ölçülmelidir.
