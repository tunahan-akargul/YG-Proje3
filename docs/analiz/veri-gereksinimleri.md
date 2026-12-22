# Kavramsal Veri Gereksinimleri (ER için analist girdisi)

> **İlgili görev:** P3-04 (#5, ER diyagramı). Bu doküman analistin **girdisidir**; ER diyagramı ve veri sözlüğünün nihai hâli [`docs/tasarim/er-diyagrami.md`](../tasarim/er-diyagrami.md) dosyasındadır.
> **Kaynak:** Teknik Şartname §4 (önerilen veri modeli) + FR-01..FR-11 analizinden çıkan ek ihtiyaçlar.
> **Sürüm:** 0.1 (taslak)

## 1. Şartname modeline göre analist önerileri

Şartname modelinin ilişkilerin "öneri" olduğunu, alternatiflerin gerekçelendirilerek seçilebileceğini ve şemanın en az 3NF olması gerektiğini söylüyor.

| # | Şartname modeli | Sorun | Öneri | Gerekçe |
|---|----------------|-------|-------|---------|
| 1 | `Ders.onkosul` tek alan | Bir dersin birden çok ön koşulu var (BIL202 ← BIL201, MAT104). Tek alan 1NF'i bozar | Ayrı **`DersOnkosul(ders_id, onkosul_ders_id)`** tablosu (M:N, kendine referans) | 1NF/3NF; KR-01 sorgusu kolaylaşır |
| 2 | Ders saati yok | KR-04 (çakışma) için gerekli | **`DersSaati(id, ders_id, gun, baslangic, bitis)`** | Bir dersin birden fazla oturumu olabilir |
| 3 | `Ders.acilma_donemi`, `tur`, `min_tamamlanan_akts` yok | KR-05 ve KR-09 için gerekli | `Ders` tablosuna alan ekle | — |
| 4 | `Ogrenci.hedef` tek alan | Hedef değiştikçe geçmiş öneriler hangi hedefe göre üretildi bilinmez | v1'de `Ogrenci.hedef` yeterli; öneri anındaki hedef **`AI_Oneri.girdi_ozeti`** içinde saklanır | Basitlik + izlenebilirlik |
| 5 | İlgi alanı yok | AI girdisinde kullanılıyor | `Ogrenci.ilgi_alanlari` (JSON/dizi) veya `OgrenciIlgi` tablosu | Etiketler basitse JSON yeterli |
| 6 | Kullanıcı/rol/danışman yok | FR-10, FR-11 | **`Kullanici(id, kullanici_adi, parola_hash, rol)`**, **`Danisman(id, kullanici_id, takma_ad)`**, `Ogrenci.kullanici_id`, `Ogrenci.danisman_id` | Erişim kontrolü |
| 7 | `DersKaydi.durum, sonuc` | `sonuc` harf notu mu? Dönem bilgisi yok, oysa son not kuralı (H-01) dönem sırası ister | `DersKaydi(id, ogrenci_id, ders_id, donem_id, harf_notu)`; `durum` harf notundan **türetilir** (saklanmaz, 3NF) | Türetilebilir veri saklanmaz |
| 8 | `Donem(yil, ad)` | Sıralama için | `Donem(id, kod UNIQUE, yil, tip GUZ/BAHAR, sira)` | H-01 sıralaması |
| 9 | `AI_Oneri` tek tablo, öneri öğeleri yok | Öğe bazlı kabul/ret (FR-07.3) ve öğe bazlı kural sonucu saklanamaz | **`AI_Oneri`** (başlık) + **`AI_OneriDetay`** (öğe) | P3-15 |
| 10 | Model/prompt sürümü yok | NFR-10, şartname §5 raporlama | `AI_Oneri.model_adi, model_surumu, prompt_surumu` | Denetlenebilirlik |
| 11 | Geri bildirim yok | FR-07.4 | `AI_Oneri.geri_bildirim_puani, geri_bildirim_notu` | — |
| 12 | `DonemPlani` – öneri bağı yok | FR-04.4 | `DonemPlani.kaynak_oneri_id` (nullable FK) | İzlenebilirlik |
| 13 | GNO / tamamlanan AKTS | Türetilebilir | **Saklanmaz**, sorgu veya servisle hesaplanır | 3NF; tutarsızlık riski yok |
| 14 | Kural parametreleri | FR-05.5 | `KuralParametre(anahtar, deger)` veya yapılandırma dosyası | Koda gömmeme |

## 2. Varlıklar ve zorunlu alanlar (öneri)

> Tip adları dilden bağımsızdır. PK = birincil anahtar, FK = yabancı anahtar, UQ = benzersiz.

**Kullanici** — id PK · kullanici_adi UQ · parola_hash · rol (OGRENCI/DANISMAN/YONETICI) · olusturma_zamani

**Danisman** — id PK · kullanici_id FK UQ · takma_ad

**Ogrenci** — id PK · kullanici_id FK UQ · danisman_id FK · takma_ad · sinif (1–4) · hedef (≤ 500) · ilgi_alanlari
*Ad, soyad, TC, e-posta ve telefon alanı YOK (NFR-03).*

**Ders** — id PK · kod UQ · ad · akts (CHECK 1–15) · sinif · acilma_donemi (GUZ/BAHAR/HER_IKISI) · tur · min_tamamlanan_akts (null olabilir) · etiketler

**DersOnkosul** — ders_id FK · onkosul_ders_id FK · PK(ders_id, onkosul_ders_id) · CHECK(ders_id ≠ onkosul_ders_id)

**DersSaati** — id PK · ders_id FK · gun · baslangic · bitis · CHECK(baslangic < bitis)

**Donem** — id PK · kod UQ (ör. 2027-BAHAR) · yil · tip · sira

**DersKaydi** — id PK · ogrenci_id FK · ders_id FK · donem_id FK · harf_notu (AA..FF) · UQ(ogrenci_id, ders_id, donem_id)

**DonemPlani** — id PK · ogrenci_id FK · donem_id FK · durum (TASLAK/KESINLESTIRILDI) · kaynak_oneri_id FK null · olusturma/guncelleme_zamani · UQ(ogrenci_id, donem_id) (FR-04.3)

**DonemPlaniDetay** — id PK · plan_id FK (ON DELETE CASCADE) · ders_id FK · UQ(plan_id, ders_id) (KR-07 veri tabanı düzeyinde de korunur)

**AI_Oneri** — id PK · ogrenci_id FK · donem_id FK · plan_id FK null · durum (BEKLIYOR/KABUL/RET/DUZENLENDI/BOS/HATA) · hata_kodu null · genel_gerekce · belirsizlik · belirsizlik_nedeni · uyarilar (JSON) · ogrenme_onerileri (JSON) · girdi_ozeti (JSON: hedef, aday kodlar, max_akts — **kimlik yok**) · model_adi · model_surumu · prompt_surumu · olusturma_zamani · karar_zamani · geri_bildirim_puani (1–5, null) · geri_bildirim_notu (≤ 500)

**AI_OneriDetay** — id PK · oneri_id FK (CASCADE) · ders_id FK **null olabilir** (katalog dışı öneri için) · onerilen_kod (AI'ın yazdığı ham kod; halüsinasyonu kaydetmek için) · oncelik · gerekce · kullanilan_girdiler (JSON) · kural_durumu (UYGUN/UYARI/ENGEL) · kural_ihlalleri (JSON) · kullanici_karari (KABUL/RET/null)

## 3. Temel ilişkiler (özet)

```mermaid
erDiagram
    Kullanici ||--o| Ogrenci : "hesabı"
    Kullanici ||--o| Danisman : "hesabı"
    Danisman ||--o{ Ogrenci : "danışmanlık yapar"
    Ogrenci ||--o{ DersKaydi : "alır"
    Ders ||--o{ DersKaydi : ""
    Donem ||--o{ DersKaydi : ""
    Ders ||--o{ DersOnkosul : "ön koşulu var"
    Ders ||--o{ DersSaati : "oturumu"
    Ogrenci ||--o{ DonemPlani : "planlar"
    Donem ||--o{ DonemPlani : ""
    DonemPlani ||--o{ DonemPlaniDetay : "içerir"
    Ders ||--o{ DonemPlaniDetay : ""
    Ogrenci ||--o{ AI_Oneri : "ister"
    Donem ||--o{ AI_Oneri : ""
    AI_Oneri ||--o{ AI_OneriDetay : "öğeleri"
    Ders |o--o{ AI_OneriDetay : ""
    AI_Oneri |o--o{ DonemPlani : "kaynak olur"
```

> Bu taslak P3-04 (#5) ER diyagramına girdidir; PK/FK ve kardinaliteler [`docs/tasarim/er-diyagrami.md`](../tasarim/er-diyagrami.md) içinde kesinleşmiştir.

## 4. Saklanmayacak veriler (bilinçli)
- Ham AI prompt'u ve ham yanıtı (FR-08.2)
- API anahtarları (yalnız ortam değişkeni)
- GNO, tamamlanan AKTS, ders "durum" alanı (türetilir)
- Gerçek kişisel tanımlayıcılar (NFR-03)
