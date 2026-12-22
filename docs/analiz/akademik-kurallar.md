# Örnek Akademik Kurallar ve Test Veri Seti

> **Görev:** P3-03 (#4) · **SDLC:** Alan kuralları · **Rol:** Analist (Tarık Kılıç)
> **İlgili gereksinimler:** FR-02, FR-05 · NFR-03, NFR-04 · AC-02, AC-03
> **Doğrulama ölçütü:** Kurallar örnek/varsayımsaldır; gerçek bir kurumun mevzuatı olarak sunulmaz.
> **Sürüm:** 0.2

> ⚠️ **ÖNEMLİ UYARI — KURGUSAL KURALLAR**
> Bu dokümandaki kurallar, not sistemi, AKTS sınırları ve ders kataloğu **"Kurgusal Üniversite — Bilgisayar Mühendisliği"** için uydurulmuş **örneklerdir**. Hiçbir gerçek üniversitenin yönetmeliğini, müfredatını veya mevzuatını temsil etmez. Uygulama arayüzünde ve README'de de bu uyarı yer almalıdır.

---

## 1. Temel tanımlar ve hesaplamalar

### 1.1 Harf notu tablosu (örnek)

| Harf | AA | BA | BB | CB | CC | DC | DD | FD | FF |
|------|----|----|----|----|----|----|----|----|----|
| Katsayı | 4.0 | 3.5 | 3.0 | 2.5 | 2.0 | 1.5 | 1.0 | 0.5 | 0.0 |
| Durum | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | KALDI | KALDI |

- **Geçer not:** DD ve üzeri. (Koşullu geçme gibi ayrıntılar kapsam dışıdır.)

### 1.2 Hesaplama kuralları

| ID | Tanım | Formül / kural |
|----|-------|----------------|
| H-01 | **Son not** | Bir ders birden fazla alındıysa dönem sırasına göre **en son** alınan not geçerlidir. |
| H-02 | **GNO** | `Σ(ders_akts × katsayı) / Σ(ders_akts)`. Her dersin yalnızca son notu kullanılır (geçen ve kalan dahil). Sonuç 2 ondalığa yuvarlanır. Hiç notu yoksa GNO tanımsızdır (`null`). |
| H-03 | **Tamamlanan AKTS** | Son notu geçer olan derslerin AKTS toplamı. |
| H-04 | **Dönem AKTS üst sınırı** | GNO ≥ 3.00 → **35** · 2.00 ≤ GNO < 3.00 → **30** · GNO < 2.00 (sınamalı) → **24** · GNO tanımsız (yeni öğrenci) → **30** |
| H-05 | **Dönem AKTS alt sınırı** | **15**. Altında kalan plan uyarı alır (engel değildir). |
| H-06 | **Plan toplam AKTS** | Plandaki katalogda var olan derslerin AKTS toplamı. Mükerrer satır bir kez sayılır. |
| H-07 | **Çakışma** | Aynı gün içinde `bas1 < bit2 && bas2 < bit1` ise iki ders çakışır. Biri tam diğeri başlarken bitiyorsa (12:00–12:00) çakışma **yoktur**. |

> Parametreler (35/30/24, 3.00/2.00, 15) koda gömülmemeli, yapılandırmadan okunmalıdır (FR-05.5).

## 2. Kural kataloğu

**Seviyeler:**
- **ENGEL:** Plan taslak olarak kaydedilebilir, ancak **kesinleştirilemez**. Kural, AI önerisinde varsa öneri öğesi ⛔ olarak işaretlenir ve plana eklenemez.
- **UYARI:** Kullanıcı bilgilendirilir. Kesinleştirmeye engel değildir.

| ID | Kural adı | Koşul (ihlal ne zaman oluşur?) | Seviye | Kullanıcı mesajı (örnek) | Kabul kriteri |
|----|-----------|-------------------------------|--------|--------------------------|---------------|
| **KR-01** | Ön koşul | Plandaki dersin `onkosullar` listesindeki derslerden en az birinin **son notu geçer değil** veya hiç alınmamış. Aynı dönemde ön koşulu ile birlikte alınması da ihlaldir. | ENGEL | "BIL308 için ön koşul eksik: BIL204." | AC-02 |
| **KR-02** | Üst AKTS sınırı | Plan toplam AKTS (H-06) > öğrencinin üst sınırı (H-04). | ENGEL | "Toplam 25 AKTS, sınırınız 24 AKTS." | AC-03 |
| **KR-03** | Alt AKTS sınırı | Plan toplam AKTS < 15 (boş plan dahil). | UYARI | "Toplam 14 AKTS; önerilen alt sınır 15 AKTS." | — |
| **KR-04** | Zaman çakışması | Plandaki iki dersin herhangi bir ders saati H-07'ye göre çakışıyor. Her çakışan ders çifti için bir ihlal üretilir. | ENGEL | "BIL304 ile BIL306 Salı 10:00–12:00 arasında çakışıyor." | AC-09 |
| **KR-05** | Açılma dönemi | Dersin `acilma_donemi` değeri planın dönem tipiyle (GÜZ/BAHAR) uyuşmuyor ve `HER_IKISI` değil. | ENGEL | "MAT201 yalnızca Güz döneminde açılır." | — |
| **KR-06** | Geçilmiş ders tekrarı | Dersin son notu zaten geçer. | ENGEL | "MAT102 dersini daha önce başarıyla tamamladınız." | AC-10 |
| **KR-07** | Mükerrer ders | Aynı ders kodu planda birden fazla kez geçiyor. | ENGEL | "BIL102 planda birden fazla kez var." | AC-10 |
| **KR-08** | Katalog dışı ders | Ders kodu katalogda yok. Genellikle AI halüsinasyonunda görülür. | ENGEL | "BIL999 ders kataloğunda bulunamadı." | AC-05 |
| **KR-09** | AKTS eşiği ön koşulu | Dersin `min_tamamlanan_akts` alanı var ve öğrencinin tamamlanan AKTS'si (H-03) bu değerin altında. | ENGEL | "BIL403 için en az 120 AKTS tamamlamış olmalısınız (sizde: 109)." | — |
| **KR-10** | Başarısız ders önceliği | Öğrencinin son notu KALDI olan bir ders bu dönem açılıyor ama planda yok. Bu uyarı, plandaki derslerden değil eksik olandan doğar. | UYARI | "Daha önce kaldığınız MAT102 bu dönem açılıyor; plana eklemeniz önerilir." | — |
| **KR-11** | Boş plan | Planda hiç ders yok. | ENGEL | "Kesinleştirmek için plana en az bir ders ekleyin." | — |

### 2.1 Kural değerlendirme sırası ve ayrıntılar
1. Mükerrer satırlar ayıklanır (KR-07). Mükerrer satır başka kurala tekrar sokulmaz.
2. Katalogda olmayan dersler işaretlenir (KR-08) ve sonraki kurallara girmez.
3. Kalan her ders için KR-05, KR-06, KR-01 ve KR-09 ayrı ayrı kontrol edilir. Bir ders birden fazla ihlal üretebilir.
4. Plan geneli: KR-02, KR-03, KR-04, KR-11 ve KR-10.
5. `kesinlestirilebilir = (ENGEL seviyeli ihlal sayısı == 0)`.
6. Çıktıdaki ihlal **sırası anlamlı değildir**. Testler ihlalleri küme olarak karşılaştırmalıdır.

### 2.2 AI önerisine özel uygulama
AI ayrı kurallar uygulamaz. **Aynı kural motoru** AI çıktısına iki şekilde uygulanır:
- **Öğe düzeyi:** Önerilen her ders tek başına KR-01, KR-05, KR-06, KR-08 ve KR-09'dan geçer. ENGEL alan öğe ⛔ işaretlenir.
- **Plan düzeyi:** Önerinin tamamı plana eklenirse ortaya çıkacak plan KR-02 ve KR-04 için kontrol edilir. Kural ihlali olursa öneri üst bilgisinde uyarı gösterilir.

Ayrıntılar: [ai-tasarimi.md](ai-tasarimi.md) §5.

### 2.3 Kural motoru sözleşmesi (öneri, dilden bağımsız)

```text
kontrol_et(ogrenci_kayitlari, katalog, donem_kodu, plan_ders_kodlari) -> {
  toplam_akts: int,
  max_akts: int,
  kesinlestirilebilir: bool,
  ihlaller: [ { kural: "KR-xx", seviye: "ENGEL"|"UYARI",
                ders?: "KOD" | "KOD1+KOD2",       # KR-04'te çift
                eksik_onkosullar?: ["KOD", ...],   # yalnız KR-01
                mesaj: str } ]
}
```
> İmza nihai değildir. Geliştirici P3-10'da dilin kurallarına göre uyarlayabilir. **Çıktı alanları** ise testlerin dayandığı sözleşmedir.

## 3. Test veri seti

Tüm dosyalar `docs/analiz/veri/` altındadır. Hepsi **sentetik ve kurgusaldır**. Seed (P3-07, #11) ve testler (P3-10 #16, P3-12 #19, P3-16) için doğrudan kullanılır.

> 🔒 **Kişisel veri yok (NFR-03):** Veri setinde ad-soyad, öğrenci numarası, TC kimlik no, e-posta, telefon veya gerçek not bilgisi **yoktur**. Öğrenciler yalnızca takma ad (`ogr_ada` …) ve sentetik kimlik (`OGR-001` …) ile temsil edilir; danışmanlar da öyle (`dan_aksoy`, `DAN-001`). Notlar ve geçmişler kurgusaldır.

| Dosya | İçerik |
|-------|--------|
| `ders_katalogu.json` | 31 ders: kod, ad, AKTS, sınıf, açılma dönemi, ön koşullar, tür, etiketler, ders saatleri, opsiyonel `min_tamamlanan_akts` |
| `donemler.json` | 2023-Güz … 2027-Güz (9 dönem) |
| `ogrenciler.json` | 6 sentetik öğrenci, 2 danışman, ders kayıtları (dönem + harf notu), her öğrenci için `_beklenen_hesaplar` (GNO, tamamlanan AKTS, üst sınır) |
| `kural_test_vakalari.json` | RT-01..RT-18: öğrenci, dönem, plan ve **beklenen** sonuç (toplam AKTS, üst sınır, kesinleştirilebilirlik, ihlaller) |

### 3.1 Sentetik öğrenciler

| ID | Takma ad | Sınıf | GNO | Tamamlanan AKTS | Üst sınır | Profilin test amacı |
|----|----------|-------|-----|-----------------|-----------|---------------------|
| OGR-001 | ogr_ada | 3 | 3.60 | 109 | 35 | Başarılı, YZ hedefli. Mutlu yol, çakışma ve AKTS eşiği testleri |
| OGR-002 | ogr_bora | 2 | 1.28 | 41 | 24 | Sınamalı. Düşük sınır, başarısız ders önceliği, tekrar alınan ders (FIZ101 FF→DC) |
| OGR-003 | ogr_cem | 1 | 2.19 | 19 | 30 | İlk dönemi bitmiş. Başarısız ön koşul (FIZ101=FF), sınır değerler |
| OGR-004 | ogr_deniz | 4 | 2.71 | 139 | 30 | Mezuniyet aşaması, web hedefi. Bitirme II, çakışma |
| OGR-005 | ogr_ece | 2 | 2.13 | 65 | 30 | Veri bilimi hedefi. DD ile geçilmiş ders tekrarı, açılmayan dönem |
| OGR-006 | ogr_fikret | 1 | — | 0 | 30 | Hiç notu yok. Varsayılan sınır, çok az uygun ders |

> Tüm öğrenci geçmişleri kendi içinde tutarlıdır: her ders, ön koşulları önceki dönemlerde geçilmiş olarak ve doğru dönem tipinde alınmıştır. Bu tutarlılık analist tarafından betikle kontrol edildi.

### 3.2 Kural test vakaları (özet)
Hedef dönem aksi belirtilmedikçe **2027-BAHAR**'dır.

| Vaka | Öğrenci | Plan | Toplam / Sınır | Kesinleştirilebilir | Beklenen ihlaller | Test edilen |
|------|---------|------|----------------|---------------------|-------------------|-------------|
| RT-01 | OGR-001 | BIL304, BIL302, BIL308, BIL408 | 22/35 | ✅ | — | Mutlu yol |
| RT-02 | OGR-001 | BIL304, BIL306, BIL302, BIL308 | 22/35 | ❌ | KR-04 (BIL304+BIL306) | Çakışma |
| RT-03 | OGR-001 | BIL304, BIL404, BIL302 | 17/35 | ❌ | KR-01 (BIL404 ← BIL304) | Ön koşulla aynı dönem |
| RT-04 | OGR-003 | BIL102, MAT102, MAT104, FIZ102, ING102 | 25/30 | ❌ | KR-01 (FIZ102 ← FIZ101) | Kalınmış ön koşul |
| RT-05 | OGR-002 | MAT102, MAT104, FIZ102, BIL204, ING102 | 25/24 | ❌ | KR-02 | Üst AKTS (sınamalı) |
| RT-06 | OGR-002 | MAT104, FIZ102, BIL204 | 16/24 | ✅ | KR-10 (MAT102), KR-10 (ING102) | Başarısız ders uyarısı |
| RT-07 | OGR-005 | BIL202, BIL204, MAT102 | 18/30 | ❌ | KR-06 (MAT102) | Geçilmiş ders tekrarı |
| RT-08 | OGR-005 | BIL202, BIL204, BIL308 | 17/30 | ❌ | KR-01 (BIL308 ← BIL204) | Eksik ön koşul |
| RT-09 | OGR-004 | BIL402, BIL406, BIL408 | 18/30 | ✅ | — | Mutlu yol (4. sınıf) |
| RT-10 | OGR-004 | BIL404, BIL408 | 10/30 | ❌ | KR-04 (BIL404+BIL408), KR-03 | Çakışma + alt sınır |
| RT-11 | OGR-005 | BIL202, BIL204, MAT201 | 17/30 | ❌ | KR-05 (MAT201) | Açılma dönemi |
| RT-12 | OGR-003 | BIL102, BIL102, MAT102, MAT104 | 17/30 | ❌ | KR-07 (BIL102) | Mükerrer ders |
| RT-13 | OGR-001 | BIL304, BIL999 | 6/35 | ❌ | KR-08 (BIL999), KR-03 | Katalog dışı (halüsinasyon) |
| RT-14 | OGR-001 | BIL403 (**2027-GÜZ**) | 8/35 | ❌ | KR-09 (BIL403), KR-03 | AKTS eşiği (109 < 120) |
| RT-15 | OGR-006 | BIL102, MAT104 | 11/30 | ❌ | KR-01 (BIL102 ← BIL101), KR-03 | Yeni öğrenci |
| RT-16 | OGR-003 | BIL102, MAT102, ING102 | 15/30 | ✅ | — | Sınır: tam 15 |
| RT-17 | OGR-003 | MAT102, MAT104, ING102 | 14/30 | ✅ | KR-03 | Sınır: 14 |
| RT-18 | OGR-004 | (boş) | 0/30 | ❌ | KR-11, KR-03 | Boş plan |

### 3.3 Kural kapsama tablosu
| Kural | Kapsayan vakalar |
|-------|------------------|
| KR-01 | RT-03, RT-04, RT-08, RT-15 |
| KR-02 | RT-05 |
| KR-03 | RT-10, RT-13, RT-14, RT-15, RT-17, RT-18 (negatif: RT-16) |
| KR-04 | RT-02, RT-10 |
| KR-05 | RT-11 |
| KR-06 | RT-07 |
| KR-07 | RT-12 |
| KR-08 | RT-13 |
| KR-09 | RT-14 |
| KR-10 | RT-06 |
| KR-11 | RT-18 |

> Her kural en az bir vakayla kapsanıyor. Test/Kalite rolü (P3-12, P3-16) bu tabloyu genişletebilir. Örneğin KR-02 için tam sınır değer vakası (toplam = sınır) eklenebilir.

## 4. Kural başına geçerli ve geçersiz örnek

Her kural için **geçerli** (kural ihlal edilmiyor) ve **geçersiz** (kural ihlal ediliyor) birer örnek aşağıdadır. Örneklerin tamamı §3'teki sentetik veriden alınmıştır; beklenen sonuçlar `kural_test_vakalari.json` ile aynıdır. Hedef dönem aksi belirtilmedikçe **2027-BAHAR**'dır.

| Kural | ✅ Geçerli örnek | ⛔ Geçersiz örnek |
|-------|------------------|-------------------|
| **KR-01** Ön koşul | **RT-01:** OGR-001 BIL304 planlıyor; ön koşulları BIL307 (AA) ve MAT201 (AA) önceki dönemlerde geçilmiş → ihlal yok. | **RT-04:** OGR-003 FIZ102 planlıyor; ön koşulu FIZ101'in son notu FF → `KR-01 (FIZ102 ← FIZ101)`. Aynı dönemde ön koşulla birlikte alma: **RT-03** (BIL404 ← BIL304). |
| **KR-02** Üst AKTS sınırı | **RT-06:** OGR-002 (sınır 24) planı 16 AKTS → ihlal yok. | **RT-05:** OGR-002 planı 25 AKTS, sınır 24 → `KR-02` ENGEL. |
| **KR-03** Alt AKTS sınırı | **RT-16:** OGR-003 planı tam 15 AKTS → uyarı yok (sınır değer). | **RT-17:** OGR-003 planı 14 AKTS → `KR-03` UYARI. |
| **KR-04** Zaman çakışması | **RT-01:** BIL304 (SAL 09–12), BIL302 (PZT 13–16), BIL308 (PER 13–16), BIL408 (ÇAR 13–16); ortak saat yok → ihlal yok. | **RT-02:** BIL304 (SAL 09–12) ile BIL306 (SAL 10–12) çakışıyor → `KR-04 (BIL304+BIL306)`. |
| **KR-05** Açılma dönemi | **RT-10:** BIL404 `HER_IKISI` olduğu için 2027-BAHAR'da alınabilir → KR-05 yok (RT-10'daki ihlaller başka kurallardan). | **RT-11:** MAT201 yalnızca GÜZ'de açılır, plan 2027-BAHAR → `KR-05 (MAT201)`. |
| **KR-06** Geçilmiş ders tekrarı | **RT-06:** OGR-002 MAT104'ü yeniden planlıyor; son notu FF (geçmemiş) → ihlal yok. | **RT-07:** OGR-005 MAT102'yi DD ile geçmiş, yeniden planlıyor → `KR-06 (MAT102)`. |
| **KR-07** Mükerrer ders | **RT-16:** BIL102, MAT102, ING102 her biri bir kez → ihlal yok. | **RT-12:** BIL102 planda iki kez → `KR-07 (BIL102)`; toplam AKTS'ye bir kez sayılır (H-06). |
| **KR-08** Katalog dışı ders | **RT-01:** plandaki dört dersin tamamı katalogda → ihlal yok. | **RT-13:** BIL999 katalogda yok → `KR-08 (BIL999)`. |
| **KR-09** AKTS eşiği | **OGR-004 geçmişi:** BIL403'ü (eşik 120) 2026-GÜZ'de aldığında önceki dönemlerde tamamladığı AKTS 131'di → eşik sağlanıyor. | **RT-14:** OGR-001 (109 AKTS) 2027-GÜZ'de BIL403 planlıyor → `KR-09 (BIL403)`. |
| **KR-10** Başarısız ders önceliği | **RT-05:** OGR-002'nin kaldığı ve bu dönem açılan MAT102, MAT104, ING102 planda → KR-10 yok. | **RT-06:** kalınan MAT102 ve ING102 açılıyor ama planda yok → iki `KR-10` UYARI. |
| **KR-11** Boş plan | **RT-01:** planda 4 ders var → ihlal yok. | **RT-18:** OGR-004 boş plan → `KR-11` ENGEL (+ `KR-03` UYARI). |

> Bu tablo P3-10 (#16) kural motoru testlerinin ve P3-12 (#19) erken entegrasyon testinin girdisidir.
