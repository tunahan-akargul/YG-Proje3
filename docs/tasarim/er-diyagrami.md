# ER Diyagramı ve Veri Sözlüğü

> **Görev:** P3-04 (#5) · **SDLC:** Veri tasarımı · **Sorumlu:** Tunahan Akargül (Lider) + Tarık Kılıç (Analist)
> **İlgili gereksinimler:** FR-02, FR-04, FR-08 (ayrıca FR-01, FR-03, FR-05, FR-07, FR-10, FR-11 · NFR-03, NFR-10)
> **Kaynaklar:** Teknik Şartname §4 (önerilen veri modeli) · [`docs/analiz/veri-gereksinimleri.md`](../analiz/veri-gereksinimleri.md) (analist girdisi) · [`docs/analiz/akademik-kurallar.md`](../analiz/akademik-kurallar.md) (H-01..H-07, KR-01..KR-11) · [`docs/analiz/ai-tasarimi.md`](../analiz/ai-tasarimi.md) (AI girdi/çıktı)
> **Uygulama:** Tablolar, ilişkiler, UNIQUE'ler, enum'lar ve ON DELETE davranışları `server/prisma/schema.prisma` (P3-07, #11) içinde uygulanır. Prisma şeması CHECK kısıtlarını ifade edemediği için §4'teki tüm CHECK'ler migration SQL'ine elle eklenir ve migration dosyası PR'a dahil edilir (CONTRIBUTING). Hedef VTYS: PostgreSQL 17.
> **Not:** Analizde belirtilmeyen uzunluklar ve bazı kısıtlar (ör. `varchar` uzunlukları, `Ders.sinif` 1–4, `UQ(yil, tip)`) seed verisine ve teknik tutarlılığa göre seçilmiştir; seed verisinin tamamı bu sınırlara uyar.
> **Sürüm:** 1.0

---

## 1. Şartname modelinden farklar (gerekçeli)

Şartname §4, ilişkilerin ve tiplerin "öneri" olduğunu, alternatifin gerekçelendirilerek seçilebileceğini ve şemanın en az 3NF olması gerektiğini söyler. Aşağıdaki farklar [`veri-gereksinimleri.md`](../analiz/veri-gereksinimleri.md) §1'deki analist önerilerinin uygulanmış hâlidir.

| Şartname | Bu modeldeki karşılığı | Gerekçe (analiz §1 maddesi) |
|----------|------------------------|-----------------------------|
| `Ders.onkosul` tek alan | Ayrı **`DersOnkosul`** tablosu (M:N, kendine referans) | 1NF/3NF; bir dersin birden çok ön koşulu var (#1) |
| — | **`DersSaati`** tablosu | KR-04 çakışma kontrolü (#2) |
| `Ders(id, kod, ad, akts)` | + `sinif`, `acilma_donemi`, `tur`, `min_tamamlanan_akts`, `etiketler` | KR-05, KR-09 (#3); `sinif` ve `etiketler` FR-02.1 ve analiz §2 (AI aday listesi) |
| `Ogrenci(id, takma_ad, hedef, seviye)` | `seviye` → `sinif`; + `ilgi_alanlari`, `kullanici_id`, `danisman_id` | AI girdisi, FR-10/FR-11 (#5, #6) |
| `Ogrenci.hedef` tek alan | Aynen tutulur; öneri anındaki maskelenmiş hedef `AI_Oneri.girdi_ozeti` içinde saklanır | Geçmiş önerinin hangi hedefe göre üretildiği izlenir (#4) |
| — | **`Kullanici`**, **`Danisman`** tabloları | Rol tabanlı erişim (#6) |
| `DersKaydi(..., durum, sonuc)` | `harf_notu` + `donem_id`; `durum` **saklanmaz**, harf notundan türetilir | H-01 son not kuralı dönem sırası ister; türetilebilir veri saklanmaz (#7) |
| `Donem(id, yil, ad)` | `Donem(id, kod, yil, tip, sira)` | H-01 sıralaması (#8) |
| `AI_Oneri(id, ogrenci_id, plan_id, ozet, gerekce, durum)` | **`AI_Oneri`** (başlık) + **`AI_OneriDetay`** (öğe); `ozet`/`gerekce` → `genel_gerekce` + öğe başına `gerekce`; + `donem_id`, `hata_kodu`, `belirsizlik`, `belirsizlik_nedeni`, `uyarilar`, `ogrenme_onerileri`, `girdi_ozeti`; `plan_id` boş olabilir | Öğe bazlı kabul/ret ve kural sonucu (#9); model/prompt sürümü (#10); geri bildirim (#11); FR-08.1, FR-08.3, #4 |
| `DonemPlani(id, ogrenci_id, donem_id, durum)` | + `kaynak_oneri_id`, zaman damgaları | FR-04.4 izlenebilirlik (#12) |
| — | GNO ve tamamlanan AKTS **saklanmaz** | Türetilebilir; tutarsızlık riski (#13) |
| — | Kural parametreleri tabloda değil, **kod dışı bir JSON yapılandırma dosyasında** (`server/src/rules/kural-parametreleri.json`, P3-10 #16) | FR-05.5 ("kod değişmeden davranış değişir"); analiz §1 #14 iki seçeneği de kabul eder |

## 2. ER diyagramı

Gösterim: `PK` birincil anahtar, `FK` yabancı anahtar, `UK` benzersiz (sözlükte `UQ`). Bileşik UNIQUE kısıtları (`DersKaydi`, `DonemPlani`, `DonemPlaniDetay`, `AI_OneriDetay`, `Donem(yil, tip)`) diyagramda alan yorumu olarak, ayrıntısıyla §4'te gösterilir. Kardinaliteler: `||` tam bir, `|o` sıfır veya bir, `o{` sıfır veya çok.

```mermaid
erDiagram
    Kullanici ||--o| Ogrenci : "öğrenci hesabı"
    Kullanici ||--o| Danisman : "danışman hesabı"
    Danisman ||--o{ Ogrenci : "danışmanlık yapar"

    Ogrenci ||--o{ DersKaydi : "alır"
    Ders ||--o{ DersKaydi : "kaydedilir"
    Donem ||--o{ DersKaydi : "içinde alınır"

    Ders ||--o{ DersOnkosul : "ön koşulları (ders_id)"
    Ders ||--o{ DersOnkosul : "ön koşul olduğu dersler (onkosul_ders_id)"
    Ders ||--o{ DersSaati : "oturumları"

    Ogrenci ||--o{ DonemPlani : "planlar"
    Donem ||--o{ DonemPlani : "için planlanır"
    DonemPlani ||--o{ DonemPlaniDetay : "içerir"
    Ders ||--o{ DonemPlaniDetay : "plana eklenir"

    Ogrenci ||--o{ AI_Oneri : "ister"
    Donem ||--o{ AI_Oneri : "için istenir"
    DonemPlani |o--o{ AI_Oneri : "istek anındaki plan (plan_id)"
    AI_Oneri |o--o{ DonemPlani : "plana kaynak olur (kaynak_oneri_id)"
    AI_Oneri ||--o{ AI_OneriDetay : "öğeleri"
    Ders |o--o{ AI_OneriDetay : "önerilen ders (katalog dışıysa yok)"

    Kullanici {
        int id PK
        varchar kullanici_adi UK
        varchar parola_hash
        Rol rol
        timestamptz olusturma_zamani
    }
    Danisman {
        int id PK
        int kullanici_id FK, UK
        varchar takma_ad
    }
    Ogrenci {
        int id PK
        int kullanici_id FK, UK
        int danisman_id FK
        varchar takma_ad
        smallint sinif
        varchar hedef
        text_dizi ilgi_alanlari
    }
    Ders {
        int id PK
        varchar kod UK
        varchar ad
        smallint akts
        smallint sinif
        AcilmaDonemi acilma_donemi
        DersTuru tur
        smallint min_tamamlanan_akts "null olabilir"
        text_dizi etiketler
    }
    DersOnkosul {
        int ders_id PK, FK
        int onkosul_ders_id PK, FK
    }
    DersSaati {
        int id PK
        int ders_id FK
        Gun gun
        time baslangic
        time bitis
    }
    Donem {
        int id PK
        varchar kod UK
        smallint yil
        DonemTipi tip "UQ(yil, tip)"
        smallint sira UK
    }
    DersKaydi {
        int id PK
        int ogrenci_id FK
        int ders_id FK
        int donem_id FK "UQ(ogrenci_id, ders_id, donem_id)"
        HarfNotu harf_notu
    }
    DonemPlani {
        int id PK
        int ogrenci_id FK
        int donem_id FK "UQ(ogrenci_id, donem_id)"
        PlanDurumu durum
        int kaynak_oneri_id FK "null olabilir"
        timestamptz olusturma_zamani
        timestamptz guncelleme_zamani
    }
    DonemPlaniDetay {
        int id PK
        int plan_id FK
        int ders_id FK "UQ(plan_id, ders_id)"
    }
    AI_Oneri {
        int id PK
        int ogrenci_id FK
        int donem_id FK
        int plan_id FK "null olabilir"
        OneriDurumu durum
        HataKodu hata_kodu "null olabilir"
        varchar genel_gerekce "null olabilir"
        Belirsizlik belirsizlik "null olabilir"
        varchar belirsizlik_nedeni "null olabilir"
        jsonb uyarilar
        jsonb ogrenme_onerileri
        jsonb girdi_ozeti
        varchar model_adi
        varchar model_surumu
        varchar prompt_surumu
        timestamptz olusturma_zamani
        timestamptz karar_zamani "null olabilir"
        smallint geri_bildirim_puani "null olabilir"
        varchar geri_bildirim_notu "null olabilir"
    }
    AI_OneriDetay {
        int id PK
        int oneri_id FK
        int ders_id FK "null olabilir"
        varchar onerilen_kod "UQ(oneri_id, onerilen_kod)"
        smallint oncelik
        varchar gerekce
        jsonb kullanilan_girdiler
        KuralDurumu kural_durumu
        jsonb kural_ihlalleri
        KullaniciKarari kullanici_karari "null olabilir"
    }
```

> `text_dizi` = PostgreSQL `text[]`; tüm Mermaid sürümlerinde güvenli render için bu adla yazılmıştır.

## 3. Sayım türleri (enum)

| Tür | Değerler | Kaynak |
|-----|----------|--------|
| `Rol` | `OGRENCI`, `DANISMAN`, `YONETICI` | FR-11.1, analiz §2 |
| `DonemTipi` | `GUZ`, `BAHAR` | `veri/donemler.json`, KR-05 |
| `AcilmaDonemi` | `GUZ`, `BAHAR`, `HER_IKISI` | FR-02.1, KR-05 |
| `DersTuru` | `ZORUNLU`, `SECMELI` | FR-02.1, `ai_girdi.schema.json` |
| `Gun` | `PZT`, `SAL`, `CAR`, `PER`, `CUM`, `CMT`, `PAZ` | `ai_girdi.schema.json` (`ders_saatleri.gun`) |
| `HarfNotu` | `AA`, `BA`, `BB`, `CB`, `CC`, `DC`, `DD`, `FD`, `FF` | Akademik kurallar §1.1 |
| `PlanDurumu` | `TASLAK`, `KESINLESTIRILDI` | FR-04.2 |
| `OneriDurumu` | `BEKLIYOR`, `KABUL`, `RET`, `DUZENLENDI`, `BOS`, `HATA` | Analiz §2, AI tasarımı §5–§6 |
| `HataKodu` | `ZAMAN_ASIMI`, `AG_HATASI`, `KOTA`, `YETKI`, `SEMA` | AI tasarımı §6 (HATA kaydı üreten durumlar) |
| `Belirsizlik` | `DUSUK`, `ORTA`, `YUKSEK` | `ai_cikti.schema.json` |
| `KuralDurumu` | `UYGUN`, `UYARI`, `ENGEL` | Analiz §2, FR-07.2 |
| `KullaniciKarari` | `KABUL`, `RET` | FR-07.3, analiz §2 |

> AI tasarımı §6'daki `BOS_ONERI` bir hata kodu değil, `durum = BOS` olarak saklanır. `GUNLUK_SINIR` ve `AI_KAPALI` durumlarında AI çağrılmadığı için öneri kaydı oluşmaz.

## 4. Veri sözlüğü

Sütun adları analiz dokümanındaki adlarla aynıdır (snake_case). "Boş" sütunu: ✅ = NULL olabilir, — = NOT NULL.

### 4.1 `Kullanici` — giriş hesabı (FR-11)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK, otomatik artan | |
| kullanici_adi | varchar(50) | — | UQ | Giriş adı (ör. `ogr_ada`). Gerçek ad içermez |
| parola_hash | varchar(255) | — | | bcrypt/argon2 özeti (NFR-11). Düz parola saklanmaz |
| rol | Rol | — | | `OGRENCI`, `DANISMAN`, `YONETICI` |
| olusturma_zamani | timestamptz | — | varsayılan `now()` | |

### 4.2 `Danisman` — akademik danışman profili (FR-10)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| kullanici_id | integer | — | FK → Kullanici.id, UQ | Bir hesap en fazla bir danışman profiline bağlanır (1:0..1) |
| takma_ad | varchar(50) | — | | Ör. `dan_aksoy` |

### 4.3 `Ogrenci` — öğrenci akademik profili (FR-01)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| kullanici_id | integer | — | FK → Kullanici.id, UQ | 1:0..1 |
| danisman_id | integer | — | FK → Danisman.id | Atanmış danışman (FR-10.1) |
| takma_ad | varchar(50) | — | | Ör. `ogr_ada` |
| sinif | smallint | — | CHECK 1–4 | FR-01.1 |
| hedef | varchar(500) | — | CHECK uzunluk 10–500 | Serbest metin akademik hedef (FR-01.2) |
| ilgi_alanlari | text[] | — | varsayılan `{}` | İlgi etiketleri (ör. `yapay-zeka`) |

**Bilinçli olarak yok:** ad, soyad, TC kimlik no, öğrenci numarası, e-posta, telefon (FR-01.3, NFR-03). GNO ve tamamlanan AKTS (türetilir, H-02/H-03).

### 4.4 `Ders` — ders kataloğu (FR-02)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| kod | varchar(6) | — | UQ, CHECK `^[A-Z]{3}[0-9]{3}$` | Ders kodu benzersiz (FR-02.3); biçim AI şemalarındaki `ders_kodu` ile aynı |
| ad | varchar(100) | — | | |
| akts | smallint | — | CHECK 1–15 | FR-02.3 |
| sinif | smallint | — | CHECK 1–4 | Dersin müfredattaki sınıfı |
| acilma_donemi | AcilmaDonemi | — | | KR-05 |
| tur | DersTuru | — | | |
| min_tamamlanan_akts | smallint | ✅ | CHECK > 0 | KR-09 eşiği (ör. BIL403 → 120) |
| etiketler | text[] | — | varsayılan `{}` | AI aday listesi için konu etiketleri |

### 4.5 `DersOnkosul` — ön koşul ilişkisi (M:N, kendine referans)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| ders_id | integer | — | PK₁, FK → Ders.id (ON DELETE CASCADE) | Ön koşulu olan ders |
| onkosul_ders_id | integer | — | PK₂, FK → Ders.id (ON DELETE RESTRICT) | Önce geçilmesi gereken ders |

Tablo kısıtı: `CHECK (ders_id <> onkosul_ders_id)` — bir ders kendi ön koşulu olamaz (FR-02.3). Ön koşul **döngüsü** (A→B→A, FR-02.5) tek satırlık bir kısıtla ifade edilemez; ekleme sırasında uygulama katmanında (CRUD API, P3-08) kontrol edilir.

### 4.6 `DersSaati` — dersin haftalık oturumları (KR-04)

Bir dersin birden fazla oturumu olabilir (analiz §1 #2). Sentetik katalogda her dersin tek oturumu vardır (V-07); 1:N model iki durumu da karşılar.

| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| ders_id | integer | — | FK → Ders.id (ON DELETE CASCADE) | |
| gun | Gun | — | | |
| baslangic | time | — | | |
| bitis | time | — | CHECK `baslangic < bitis` | Oturum süresi pozitif (analiz §2). Oturumlar arası çakışma H-07/KR-04 ile kural motorunda denetlenir |

### 4.7 `Donem` — akademik dönem
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| kod | varchar(10) | — | UQ, CHECK `kod = yil \|\| '-' \|\| tip` | Ör. `2027-BAHAR`. `(yil, tip)` ile tutarlılığı CHECK korur; biçim `donemler.json` ve AI girdi şemasıyla aynıdır |
| yil | smallint | — | UQ(yil, tip) | |
| tip | DonemTipi | — | | |
| sira | smallint | — | UQ | Kronolojik sıra; H-01 "son not" bu sıraya göre belirlenir |

### 4.8 `DersKaydi` — öğrencinin aldığı ders ve notu (FR-03)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| ogrenci_id | integer | — | FK → Ogrenci.id | |
| ders_id | integer | — | FK → Ders.id (ON DELETE RESTRICT) | Kaydı olan ders silinemez (FR-02.4) |
| donem_id | integer | — | FK → Donem.id | |
| harf_notu | HarfNotu | — | | Kesinleşmiş not (V-02) |

Tablo kısıtı: `UNIQUE (ogrenci_id, ders_id, donem_id)` — aynı ders aynı dönemde bir kez alınır; farklı dönemlerde tekrar alınabilir (H-01). `durum` (GEÇTİ/KALDI) saklanmaz: `harf_notu ∈ {AA..DD}` → GEÇTİ, `{FD, FF}` → KALDI.

### 4.9 `DonemPlani` — öğrencinin dönem planı (FR-04)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| ogrenci_id | integer | — | FK → Ogrenci.id | |
| donem_id | integer | — | FK → Donem.id | |
| durum | PlanDurumu | — | varsayılan `TASLAK` | ENGEL varken `KESINLESTIRILDI` olamaz (FR-04.2, uygulama katmanı) |
| kaynak_oneri_id | integer | ✅ | FK → AI_Oneri.id (ON DELETE SET NULL) | Plan bir AI önerisinden oluşturulduysa (FR-04.4) |
| olusturma_zamani | timestamptz | — | varsayılan `now()` | |
| guncelleme_zamani | timestamptz | — | her güncellemede yenilenir | |

Tablo kısıtı: `UNIQUE (ogrenci_id, donem_id)` — öğrenci başına dönemde tek plan (FR-04.3).

### 4.10 `DonemPlaniDetay` — plandaki dersler
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| plan_id | integer | — | FK → DonemPlani.id (ON DELETE CASCADE) | Plan silinince satırları da silinir |
| ders_id | integer | — | FK → Ders.id (ON DELETE RESTRICT) | Planda kullanılan ders silinemez (FR-02.4) |

Tablo kısıtı: `UNIQUE (plan_id, ders_id)` — mükerrer ders (KR-07) veri tabanı düzeyinde de engellenir.

### 4.11 `AI_Oneri` — AI öneri isteği ve sonucu (FR-08, NFR-10)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| ogrenci_id | integer | — | FK → Ogrenci.id | |
| donem_id | integer | — | FK → Donem.id | Önerinin istendiği dönem |
| plan_id | integer | ✅ | FK → DonemPlani.id (ON DELETE SET NULL) | İstek anındaki mevcut plan |
| durum | OneriDurumu | — | varsayılan `BEKLIYOR` | |
| hata_kodu | HataKodu | ✅ | CHECK `(durum = 'HATA') = (hata_kodu IS NOT NULL)` | HATA kaydında zorunlu, diğer durumlarda boş (FR-08.3); kişisel veri içermez |
| genel_gerekce | varchar(600) | ✅ | | AI çıktısı `genel_gerekce` (şemada en fazla 600); HATA kaydında boş |
| belirsizlik | Belirsizlik | ✅ | | HATA kaydında boş |
| belirsizlik_nedeni | varchar(300) | ✅ | | |
| uyarilar | jsonb | — | varsayılan `[]` | `{kaynak: AI\|KURAL, mesaj, kural?}` listesi: AI'ın kendi uyarıları ve plan düzeyi kural uyarıları (D-5, D-6) ayırt edilerek saklanır |
| ogrenme_onerileri | jsonb | — | varsayılan `[]` | `{baslik, aciklama, ilgili_ders?}` listesi |
| girdi_ozeti | jsonb | — | | AI'a giden asgari girdinin özeti: maskelenmiş hedef, aday kodlar, `max_akts`. **Kimlik, takma ad, not yok** |
| model_adi | varchar(100) | — | | NFR-10 |
| model_surumu | varchar(100) | — | | NFR-10 |
| prompt_surumu | varchar(20) | — | | Ör. `prompt_v1` |
| olusturma_zamani | timestamptz | — | varsayılan `now()` | Günlük sınır sayımı da buna göre yapılır (NFR-08) |
| karar_zamani | timestamptz | ✅ | | Kullanıcı kararı verildiğinde dolar |
| geri_bildirim_puani | smallint | ✅ | CHECK 1–5 | FR-07.4 |
| geri_bildirim_notu | varchar(500) | ✅ | | FR-07.4 |

**Bilinçli olarak yok:** ham prompt ve ham AI yanıtı (FR-08.2). İndeks: `(ogrenci_id, olusturma_zamani)` — öneri geçmişi ve günlük sınır sorguları için.

### 4.12 `AI_OneriDetay` — öneri öğesi (FR-07.2, FR-07.3)
| Alan | Tip | Boş | Kısıt | Açıklama |
|------|-----|-----|-------|----------|
| id | integer | — | PK | |
| oneri_id | integer | — | FK → AI_Oneri.id (ON DELETE CASCADE) | |
| ders_id | integer | ✅ | FK → Ders.id (ON DELETE RESTRICT) | Katalog dışı (halüsinasyon) öneride boş |
| onerilen_kod | varchar(6) | — | UQ(oneri_id, onerilen_kod) | AI'ın yazdığı ham kod; halüsinasyon da kaydedilir (AI tasarımı D-3: değerlendirme metriğine sayılır). Aynı ders iki kez önerilirse ikincisi atılır (D-4) |
| oncelik | smallint | — | CHECK 1–8 | `ai_cikti.schema.json` |
| gerekce | varchar(400) | — | | Öğe gerekçesi (öneri gerekçesinin saklandığı alan) |
| kullanilan_girdiler | jsonb | — | | Ör. `["hedef", "tamamlanan:BIL307"]` (NFR-06) |
| kural_durumu | KuralDurumu | — | | Kural motoru sonucu ✅/⚠️/⛔ |
| kural_ihlalleri | jsonb | — | varsayılan `[]` | Kural motoru ihlal listesi (`kural`, `seviye`, `mesaj` …) |
| kullanici_karari | KullaniciKarari | ✅ | | Öğe bazlı karar; karar verilmeden boş |

**Öneri gerekçesi ve kullanıcı kararı nerede?** Gerekçe: `AI_Oneri.genel_gerekce` + `AI_OneriDetay.gerekce` ve `kullanilan_girdiler`. Kullanıcı kararı: `AI_Oneri.durum` (KABUL/RET/DUZENLENDI) + `karar_zamani` + geri bildirim alanları ve öğe bazında `AI_OneriDetay.kullanici_karari`.

## 5. Silme davranışları (ON DELETE)

| İlişki | Davranış | Neden |
|--------|----------|-------|
| `DersOnkosul.ders_id` → Ders | CASCADE | Ders silinirse kendi ön koşul satırları anlamsızdır |
| `DersOnkosul.onkosul_ders_id` → Ders | RESTRICT | Başka dersin ön koşulu olan ders silinemez |
| `DersSaati.ders_id` → Ders | CASCADE | Oturumlar derse aittir |
| `DonemPlaniDetay.plan_id` → DonemPlani | CASCADE | Analiz §2 |
| `AI_OneriDetay.oneri_id` → AI_Oneri | CASCADE | Analiz §2 |
| `AI_Oneri.plan_id`, `DonemPlani.kaynak_oneri_id` | SET NULL | Bağlantı isteğe bağlıdır; biri silinince diğeri korunur |
| Diğer tüm FK'ler | RESTRICT | Kullanımdaki kayıt silinemez (FR-02.4); veri bozulmaz |

## 6. 3NF gözden geçirmesi

| Kontrol | Sonuç |
|---------|-------|
| **1NF** — tekrarlayan grup yok | Ön koşullar `DersOnkosul`, ders saatleri `DersSaati`, öneri öğeleri `AI_OneriDetay`, plan dersleri `DonemPlaniDetay` tablolarına ayrıldı. |
| **2NF** — bileşik anahtarda kısmi bağımlılık yok | Bileşik aday anahtarlar `DersKaydi(ogrenci_id, ders_id, donem_id)`, `DonemPlani(ogrenci_id, donem_id)`, `DonemPlaniDetay(plan_id, ders_id)`, `AI_OneriDetay(oneri_id, onerilen_kod)` ve `Donem(yil, tip)`'tir; anahtar dışı alanların tamamı anahtarın bütününe bağlıdır. `DersOnkosul`'un anahtar dışı alanı yoktur. |
| **3NF** — anahtar dışı alanlar arasında geçişli bağımlılık yok | `DersKaydi.durum` harf notundan, GNO/tamamlanan AKTS/dönem üst sınırı kayıtlardan türetildiği için **saklanmaz**. `Donem` tablosunda `kod`, `(yil, tip)` ve `sira` üçü de aday anahtardır (UQ); aday anahtarlar arası bağımlılık 3NF'i bozmaz. `kod`, `(yil, tip)`'ten türetilebilir ama analiz §1 #8 gereği saklanır; tutarlılığı `CHECK (kod = yil \|\| '-' \|\| tip)` ile korunur. Aşağıdaki iki bilinçli denormalizasyon dışında geçişli bağımlılık yoktur. |
| **Bilinçli denormalizasyon** | (1) `AI_Oneri.ogrenci_id` / `donem_id`: `plan_id` doluyken plandan türetilebilir. `plan_id` boş olabildiği, öneri geçmişi ve günlük sınır sorguları da plansız çalıştığı için tutulur; tutarlılık uygulama katmanında korunur. (2) `AI_OneriDetay.onerilen_kod`: AI'ın yazdığı ham kodun değişmez **anlık görüntüsüdür**; `ders_id` doluyken `Ders.kod` ile aynıdır ama katalog dışı öneride tek kayıttır (AI tasarımı D-3). |
| Bilinçli tercih: dizi alanlar | `Ogrenci.ilgi_alanlari` ve `Ders.etiketler` `text[]` olarak tutulur. Analiz §1 #5: "Etiketler basitse JSON yeterli". Bu alanlar ilişkisel olarak birleştirilmez, yalnızca AI girdisine olduğu gibi aktarılır. İhtiyaç olursa `OgrenciIlgi` / `DersEtiket` tablolarına ayrılabilir. |
| Bilinçli tercih: `jsonb` anlık görüntüler | `AI_Oneri.uyarilar`, `ogrenme_onerileri`, `girdi_ozeti` ve `AI_OneriDetay.kullanilan_girdiler`, `kural_ihlalleri` öneri **anındaki** değişmez kayıtlardır (denetlenebilirlik, NFR-10). Sonradan güncellenmez. Ders kodlarını yalnızca anlık metin olarak içerir (ör. `tamamlanan:BIL307`); FK bütünlüğü beklenmez. |
| Uygulama katmanı değişmezleri | `AI_Oneri.plan_id` doluysa planın `ogrenci_id`/`donem_id` değeri öneriyle aynı olmalıdır; `DonemPlani.kaynak_oneri_id` aynı öğrencinin önerisini göstermelidir. `Ogrenci.kullanici_id` yalnızca `rol = OGRENCI`, `Danisman.kullanici_id` yalnızca `rol = DANISMAN` olan hesaba bağlanır; bir hesap iki profile birden bağlanamaz. |

## 7. Saklanmayan veriler (bilinçli)

Analiz §4 ile aynıdır: ham AI prompt'u ve yanıtı (FR-08.2), API anahtarları (yalnız ortam değişkeni, NFR-02), GNO / tamamlanan AKTS / ders durumu (türetilir), gerçek kişisel tanımlayıcılar (NFR-03).

## 8. Kural motoru ve AI ile bağlantı

| İhtiyaç | Kullanılan tablo/alan |
|---------|----------------------|
| H-01 son not | `DersKaydi` + `Donem.sira` |
| H-02 GNO, H-03 tamamlanan AKTS, H-04 üst sınır | `DersKaydi.harf_notu` + `Ders.akts` (hesaplanır) |
| KR-01 ön koşul | `DersOnkosul` + son notlar |
| KR-02 üst AKTS | H-04 (`DersKaydi` + `Ders.akts`) + H-06 (`DonemPlaniDetay` + `Ders.akts`) |
| KR-03 alt AKTS | H-06 + yapılandırma parametresi |
| KR-04 çakışma | `DersSaati` |
| KR-05 açılma dönemi | `Ders.acilma_donemi` + `Donem.tip` |
| KR-06 geçilmiş ders | `DersKaydi` son notu |
| KR-07 mükerrer | `UNIQUE (plan_id, ders_id)` + kural motoru |
| KR-08 katalog dışı | `Ders.kod` (yoksa ihlal); AI'da `AI_OneriDetay.ders_id = NULL` |
| KR-09 AKTS eşiği | `Ders.min_tamamlanan_akts` + H-03 |
| KR-10 başarısız ders önceliği | `DersKaydi` son notu + `Ders.acilma_donemi` + `Donem.tip` |
| KR-11 boş plan | `DonemPlaniDetay` satır sayısı |
| AI asgari girdi | `Ogrenci.hedef`, `ilgi_alanlari`, `sinif` + son notlardan türetilen ders kodları (not değerleri gönderilmez) |

## 9. Seed eşlemesi (`docs/analiz/veri/*.json` → tablolar)

Seed (P3-07, #11) yeni alan eklemeden aşağıdaki eşlemeyi kullanır:

| Kaynak | Hedef | Kural |
|--------|-------|-------|
| `donemler.json` `kod`, `yil`, `ad` | `Donem.kod`, `yil`, `tip` | `ad` (GUZ/BAHAR) → `tip`. `sira` dosyada yoktur; dosyadaki kronolojik sıradan (1, 2, …) atanır |
| `ders_katalogu.json` ders alanları | `Ders` | Eksik `min_tamamlanan_akts` → NULL |
| `ders_katalogu.json` `onkosullar[]` | `DersOnkosul` | Her ön koşul kodu bir satır |
| `ders_katalogu.json` `ders_saatleri[]` | `DersSaati` | `HH:MM` → `time` |
| `ogrenciler.json` `danismanlar[]` | `Kullanici` (`rol = DANISMAN`) + `Danisman` | `kullanici_adi = takma_ad` |
| `ogrenciler.json` `ogrenciler[]` | `Kullanici` (`rol = OGRENCI`) + `Ogrenci` | `kullanici_adi = takma_ad`; `danisman_id` sentetik kimlik (`DAN-xxx`) üzerinden eşlenir |
| `ogrenciler.json` `kayitlar[]` | `DersKaydi` | `ders_kodu` → `Ders.id`, `donem` → `Donem.id` |

- Sentetik kimlikler (`OGR-xxx`, `DAN-xxx`) veri tabanında **saklanmaz**; seed ve testlerde eşleme `Kullanici.kullanici_adi = takma_ad` (UQ) üzerinden yapılır.
- Seed kullanıcılarının parolası repoya yazılmaz (NFR-02): `server/.env` içindeki `SEED_PAROLA` değişkeninden (en az 12 karakter) alınır ve bcrypt ile hash'lenir (NFR-11). Değişken boşsa seed rastgele bir parola üretir ve yalnızca bir kez konsola (stderr) yazar. Parola yalnızca hesap ilk oluşturulurken uygulanır; seed yeniden çalıştırıldığında mevcut hesapların parolası ve rolü değişmez.
- Seed tekrar çalıştırılabilir ve JSON ile senkrondur: JSON'dan çıkarılan ön koşul ve ders kaydı satırları silinir; kullanıcıların oluşturduğu plan ve öneriler korunur.
- `_beklenen_hesaplar` alanları seed edilmez; yalnızca test beklentisidir (GNO ve AKTS türetilir).

## 10. Açık sorular (ekip kararı gerekir)

Aşağıdakiler modele **kafadan eklenmemiştir**; mevcut varsayım belirtilmiştir.

| # | Soru | Mevcut varsayım |
|---|------|-----------------|
| ER-S1 | Sağlayıcı 5xx veya beklenmeyen iç hata hangi `hata_kodu` ile kaydedilir? AI tasarımı §6'da yok. | Şimdilik `AG_HATASI`. Yeni kod gerekirse enum'a migration ile eklenir (P3-13) |
| ER-S2 | `model_adi` / `model_surumu` yapılandırmadan mı, sağlayıcı yanıtından mı alınır? | Yapılandırmadan (`AI_PROVIDER`, `AI_MODEL`); bu yüzden HATA kayıtlarında da NOT NULL tutulabilir |
| ER-S3 | FR-10.1'deki "aktif plan" hangi döneme göre belirlenir? `Donem`'de bayrak yok. | Uygulama yapılandırmasındaki planlama dönemi (P3-08/P3-09) |
| ER-S4 | Eş zamanlı tek istek (FR-09.4) ve günlük sınır (NFR-08): kayıt AI yanıtından sonra oluştuğu için DB devam eden isteği göremez; HATA kayıtları sınıra sayılır mı? | Eş zamanlılık kilidi uygulama katmanında; günlük sınır `AI_Oneri` satır sayısıyla (HATA dahil) |
| ER-S5 | Aynı plana ardışık iki öneri kabul edilirse `kaynak_oneri_id` son öneriyle güncellenir. Yeterli mi? | Evet (FR-04.4 tek bağlantı istiyor) |
