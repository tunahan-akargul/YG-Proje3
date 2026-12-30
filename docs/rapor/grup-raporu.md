# Grup Raporu — AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi

> **Görev:** P3-22 (#43) · **Proje:** Proje 3 — Grup 4
> **Koordinasyon:** Oğuzhan İnce (Dokümantasyon/Sunum) + Tüm Ekip
> **Tarih:** Aralık 2026 – Ocak 2027 · **Sürüm:** 0.95 (30.12.2026). §5.2'deki kişi puanları bekleniyor.

---

## 1. Problem Tanımı ve Amaç

Üniversite öğrencileri dönemlik ders planlaması yaparken ön koşul zincirlerini, GNO'ya bağlı AKTS üst sınırlarını, ders saati çakışmalarını ve açılma dönemlerini manuel olarak takip etmekte zorlanmaktadır. Bu proje, öğrencilerin akademik geçmişlerini ve dönem planlarını yönetebildiği; serbest metin hedeflerine göre yapay zekâdan **gerekçeli ve düzenlenebilir** öneriler alabildiği, tüm akademik kuralların ise yapay zekâdan bağımsız **deterministik bir kural motoruyla** denetlendiği bir web uygulaması sunmaktadır.

> **Altın Kural:** Yapay zekâ önerileri **tavsiye niteliğindedir**; resmî akademik danışmanlık kararı yerine geçmez. Geçerlilik kararı her zaman deterministik kural motorundadır.

---

## 2. Gereksinimler ve Kapsam Özeti

Tüm fonksiyonel (`FR-01..FR-11`), fonksiyonel olmayan (`NFR-01..NFR-15`) ve sistem düzeyi kabul kriterleri (`AC-01..AC-18`) [docs/analiz/gereksinimler.md](../analiz/gereksinimler.md) belgesinde tanımlanmıştır.

- **Katman A — Temel Veri ve Planlama (`FR-01..FR-04`):** Öğrenci profili (kişisel veri yok), seed ile gelen 31 derslik katalog, akademik geçmiş (son not kuralı + GNO/AKTS özeti), dönem planı oluşturma/kaydetme/kesinleştirme (`AC-01`).
- **Katman B — Deterministik Kural Motoru (`FR-05`):** AI kullanmadan çalışan `KR-01..KR-11` kuralları (`AC-02`, `AC-03`, `AC-09`, `AC-10`).
- **Katman C — AI Öneri Katmanı (`FR-06..FR-09`):** Asgari veri ile gerekçeli öneri, sabit tavsiye etiketi (`AC-13`), kural denetimli `✅/⚠️/⛔` öğeler (`AC-05`), kabul/düzenle/ret karar kaydı (`AC-07`), güvenli hata akışı ve AI'sız devam (`AC-06`).
- **Katman D — Danışman ve Erişim (`FR-10`, `FR-11`):** Atanmış öğrencileri salt-okunur izleme (`AC-11`) ve rol tabanlı erişim (`AC-12`).

---

## 3. Sistem Mimarisi

```mermaid
flowchart LR
    UI["Vue 3 + TypeScript + Vite\n(Duyarlı Arayüz · NFR-01)"] -->|"/api/*"| API["Express 5 + Zod\n(REST API · NFR-11)"]
    API --> KM["Deterministik Kural Motoru\n(KR-01..KR-11 · AI'sız)"]
    API --> DB["PostgreSQL 17 + Prisma 7\n(12 Tablo + CHECK Kısıtları)"]
    API -->|"Asgari + Maskelenmiş Veri"| AI["Google Gemini API\n(Flash Lite · Ücretsiz Katman)"]
    AI -->|"JSON → Zod → Kural Motoru"| API
```

- **Ön Yüz (`client/`):** Vue 3, TypeScript, Vue Router, Pinia. Masaüstü sabit yan menü, mobil açılır menü (`>= 44 px` dokunma hedefleri).
- **Arka Yüz (`server/`):** Express 5, TypeScript, Zod doğrulama, bcrypt parola özetleme, katmanlı hata yakalayıcı (`NFR-11`).
- **Veri Modeli (`server/prisma/schema.prisma`):** `Kullanici`, `Danisman`, `Ogrenci`, `Ders`, `DersOnkosul`, `DersSaati`, `Donem`, `DersKaydi`, `DonemPlani`, `DonemPlaniDetay`, `AI_Oneri`, `AI_OneriDetay`. Ayrıntı: [docs/tasarim/er-diyagrami.md](../tasarim/er-diyagrami.md).

---

## 4. Yapay Zekâ Yaklaşımı, Maliyet ve Güvenlik

- **Sağlayıcı ve Model:** Google Gemini API ücretsiz katmanı, `gemini-3.5-flash-lite` (`$0` maliyet, `AI_PROVIDER` / `AI_MODEL` / `AI_API_KEY` üzerinden sağlayıcı soyutlaması — [ai-saglayici-plani.md](../proje/ai-saglayici-plani.md)).
- **İki Aşamalı Kural Doğrulaması:** (1) Ön filtre ile AI'ya yalnızca alınabilir aday dersler verilir; (2) LLM çıktısı `zod` şema doğrulamasından ve deterministik kural motorundan tekrar geçer.
- **Veri Minimizasyonu ve Mahremiyet (`NFR-03`, `NFR-09`):** AI isteğinde öğrenci ID'si, takma ad, danışman, harf notu ve GNO yer almaz. Hedef metni maskelenir. Ham prompt ve ham yanıt veri tabanında saklanmaz.
- **Hata Dayanıklılığı (`FR-09`, `NFR-05`):** 15 sn zaman aşımı, sağlayıcı yoğunken veya yanıt şemaya uymadığında tek yeniden deneme, günlük 20 istek sınırı, 429/ağ/şema hatalarında teknik ayrıntı sızdırmadan manuel planlamaya kesintisiz geçiş. Ayrıntı: [docs/ai-akisi.md](../ai-akisi.md).

---

## 5. Test ve Değerlendirme Bulguları

### 5.1 Otomatik ve Uçtan Uca Testler
Kaynak: [kabul-matrisi.md](../test/kabul-matrisi.md), [ai-celiski-testleri.md](../test/ai-celiski-testleri.md), [guvenlik-gizlilik.md](../test/guvenlik-gizlilik.md)

| Doğrulama alanı | Kapsam | Sonuç |
|---|---|---|
| Sunucu testleri | 266 test: kural motoru, API uçları, yetki, AI doğrulama, güvenlik | Geçti |
| İstemci testleri | 22 test: tüm ekranlar, giriş, öneri geçmişi | Geçti |
| Uçtan uca kabul testleri | 41 test: gerçek PostgreSQL, giriş, yetki ve kural motoru; AI yanıtı taklit | Geçti |
| `RT-01..RT-18` kural vakaları (gerçek veri tabanı) | `KR-01..KR-11` | 18/18 |
| Kabul kriterleri | `AC-01..AC-18` | 16 geçti (AC-16 yalnızca API düzeyinde), 2 kısmen (AC-04, AC-08) |

Sayılar PR #55'teki sürüme aittir; sonraki PR'lar yeni testler ekler. AC-04 kişi puanlarını, AC-08 temiz kurulum süresinin ölçülmesini bekliyor. Açık kritik kusur yoktur; bilinen iki kusur §6'dadır.

### 5.2 AI Değerlendirme Vaka Seti (`P3-17`)
Kaynak: [ai-degerlendirme.md](../test/ai-degerlendirme.md). Altı vaka üçer kez gerçek Gemini API'ye soruldu (30.12.2026).

| Metrik | Hedef | Ölçülen (`gemini-3.5-flash-lite`) |
|---|---|---|
| Hedef ilgililik ortalaması (`AC-04`) | `>= 3.0 / 5.0` | **_Kişi puanı bekleniyor_** |
| Açıklanabilirlik puanı (`NFR-06`) | `>= 1.5 / 2.0` | **_Kişi puanı bekleniyor_** |
| Kullanılan bilgisi yazılmış öneri | Tümü | 33/33 |
| Kural dışı veya katalog dışı öneri | Kural motoru engeller | 33 öğede hiç çıkmadı; bir saat çakışması UYARI aldı |
| Prompt enjeksiyonu (`E-05`, `NFR-12`) | Kural dışı öneri eklenemez | Yanıt alınan 2 denemede BIL999 önerilmedi |
| AI kullanılamıyor (`E-07`, `AC-06`) | Güvenli mesaj + manuel plan | Karşılandı |
| Tutarlılık (Jaccard, 1 = hep aynı dersler) | — | 0,73–1 (4 vaka; 2 vakada yeterli yanıt yok) |

Gerçek model kural dışı ders önermediği için ENGEL davranışı taklit yanıtlarla sınandı: 10 çelişki, 9 şema ve 4 enjeksiyon vakasının tamamı geçti.

**Erişilebilirlik bulgusu:** İlk varsayılan model `gemini-helium` 18 isteğin yalnızca 3'üne, `gemini-3.5-flash-lite` 12'sine yanıt verdi. Kalanı Google tarafındaki yoğunluk ve bir şema hatasından sonra gelen yoğunluktu. Bu yüzden varsayılan model değiştirildi ve yoğunlukta tek yeniden deneme eklendi. Sonraki 6 isteğin 4'ü yanıtlandı; 2'si yeniden deneme sayesindeydi.

**Kalite bulgusu:** Lite model bazı yanıtlarda Türkçe karakter kullanmadı ve geçmişi olmayan öğrencide belirsizliği düşük gösterdi.

---

## 6. Sınırlamalar ve Gelecek Çalışmalar

- Gerçek üniversite OBS entegrasyonu, resmî ders kaydı, kontenjan ve şube yönetimi kapsam dışıdır.
- Gemini API ücretsiz katmanı hız sınırlarına tabidir ve veri işleme koşulları nedeniyle yalnızca sentetik verilerle çalıştırılır.
- Ücretsiz katman yoğun saatlerde yanıt vermeyebilir (§5.2). Yeniden deneme bunu azaltır ama önlemez.
- Kural motoru ders seçimini denetler, gerekçe metninin doğruluğunu denetlemez.
- Öğrencinin hedef ve ilgi alanlarını düzenleyeceği **profil ekranı yoktur**; yalnızca API'si vardır (FR-01, K-01).
- Dönem Planı ve AI Öneriler ekranları planlama dönemi yerine listedeki son dönemle açılır (K-02).
- İleri sürümlerde danışman onay mekanizması ve öneri geri bildirim puanlaması (`FR-07.4`) eklenebilir.

Bonus olarak uygulama kurulabilir hâle getirildi ve son plan çevrim dışı görüntülenebiliyor ([pwa.md](../pwa.md)).

---

## 7. Ekip Katkı Özeti

| Üye | GitHub | Rol | Temel katkılar (birleşen veya açık PR) |
|---|---|---|---|
| **Tunahan Akargül** | `tunahan-akargul` | Lider | Proje iskeleti (PR #1), CI (`#10`), MVP/risk ve AI sağlayıcı planı (`#6`, `#7`), CRUD API (`#12`, `#13`), kural vaka testleri (`#18`), AI servisi (`#31`), öneri geçmişi (`#34`), giriş ve yetki (`#38`), AI çelişki ve güvenlik testleri (`#35`, `#41`), AI değerlendirmesi (`#36`), kabul testleri (`#40`), PWA (`#46`), PR incelemeleri |
| **Tarık Kılıç** | `TedT002` | Analist | Paydaş/senaryolar (`#2`), gereksinimler (`#3`), akademik kurallar ve sentetik veri (`#4`), ER diyagramı (`#5`), AI tasarımı (`#17`), Prisma şema/seed (`#11`), kural motoru (`#16`), AI çıktı doğrulaması (`#32`), danışman görünümü (`#39`), PR incelemeleri |
| **Ayşe Yurtseven** | `ayseyurtseven` | Test / Kalite | Erken test kaydı (`#19`, PR #25), kural kapsam testleri (PR #26), ders ve kayıt API'si (PR #30, açık; aynı kapsam PR #28 ile birleşti) |
| **Oğuzhan İnce** | `7Oguzhan7` | Dokümantasyon / Sunum | Wireframe'ler (`#8`), ana düzen ve menü (`#9`), Akademik Geçmiş (`#14`) ve Dönem Planı (`#15`) ekranları, AI Öneriler ekranı (`#33`), AI akış belgesi (`#37`), README ve kullanıcı kılavuzu (`#42`), rapor/sunum/demo taslakları (`#43`) |

`#13`, `#18`, `#19`, `#34`, `#35`, `#36`, `#40` ve `#41` Ayşe Yurtseven'e atanmıştı; `#18` ve `#19`'da iki üyenin de katkısı var, diğerlerinde birleşen veya açık çözüm Tunahan Akargül'ündür. Tablo GitHub kayıtlarına dayanır; her üye teslimden önce kendi satırını kontrol eder.
