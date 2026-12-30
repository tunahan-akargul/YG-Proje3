# AI Teknik Akışı ve Kullanıcı Deneyimi Belgesi

> **Görev:** P3-18 (#37) · **Sorumlu:** Oğuzhan İnce (Dokümantasyon/Sunum)
> **İlgili Gereksinimler:** `FR-06.1`, `FR-07`, `FR-08`, `FR-09`, `NFR-04`, `NFR-05`, `NFR-06`, `NFR-09`, `NFR-10`, `NFR-12`
> **İlgili Belgeler:** [ai-tasarimi.md](analiz/ai-tasarimi.md) · [ai-saglayici-plani.md](proje/ai-saglayici-plani.md) · [wireframes/04-ai-oneri.svg](tasarim/wireframes/04-ai-oneri.svg)

> ⚠️ **Temel İlke:** Yapay zekâ önerileri **yalnızca tavsiye niteliğindedir**; resmî akademik danışmanlık kararının yerine geçmez. Bir ders planının geçerliliğine her zaman yapay zekâdan bağımsız **deterministik kural motoru** karar verir (`KR-01..KR-11`).

---

## 1. Uçtan Uca AI Teknik Akışı

```mermaid
flowchart TD
    A["Öğrenci: 'Yeni AI Önerisi Al'\n(AiOnerilerView.vue)"] --> B["POST /api/oneriler\n{ ogrenci_id, donem_kodu }"]
    B --> C{"Günlük sınır (<=20)\nve eş zamanlı istek kontrolü"}
    C -->|"Sınır aşıldı"| H1["GUNLUK_SINIR\nManuel planlamaya yönlendir"]
    C -->|"Uygun"| D["Ön Filtre: Deterministik Kural Motoru\n(Yalnızca alınabilir aday dersler + max_akts)"]
    D --> E["Veri Minimizasyonu & Maskeleme\n(E-posta/telefon/11 hane → GİZLENDİ)\nKimlik, takma ad, GNO, notlar ÇIKARILIR"]
    E --> F["Gemini API (Flash sınıfı, prompt_v1)\nZaman aşımı: 15 sn · JSON çıktı"]
    F -->|"Zaman aşımı / Ağ / Kota / Yetki"| H2["AI_Oneri: durum=HATA\nTürkçe güvenli mesaj + Manuel plan açık"]
    F -->|"JSON yanıt"| G{"Zod Şema Doğrulaması\n(ai_cikti.schema.json)"}
    G -->|"Geçersiz (1. deneme)"| F
    G -->|"Geçersiz (2. deneme)"| H3["HATA (SEMA)\nHam yanıt kullanıcıya gösterilmez"]
    G -->|"Geçerli"| I["Son Doğrulama: Deterministik Kural Motoru\nHer öğe → ✅ UYGUN / ⚠️ UYARI / ⛔ ENGEL"]
    I -->|"Liste boş veya tümü ⛔"| H4["AI_Oneri: durum=BOS\nManuel planlama önerilir"]
    I -->|"En az 1 uygun/uyarı öğe"| J["DB Kayıt: AI_Oneri + AI_OneriDetay\n(Ham prompt/yanıt SAKLANMAZ)"]
    J --> K["Arayüzde Gösterim\nSabit Tavsiye Etiketi + Gerekçe +\n'Bu öneride kullanılan bilgiler'"]
    K --> L{"Kullanıcı Kararı (FR-07.3)"}
    L -->|"Tümüyle Kabul"| M["PATCH /api/oneriler/:id/karar\n+ PUT /api/planlar (⛔ öğeler eklenmez)"]
    L -->|"Düzenle (Öğe Bazlı)"| M
    L -->|"Tümüyle Reddet"| N["PATCH /api/oneriler/:id/karar (RET)\nPlana ekleme yapılmaz"]
```

---

## 2. Veri Minimizasyonu: AI'ya Gönderilen ve Gönderilmeyen Bilgiler (`FR-06.1`, `NFR-09`)

Yapay zekâ sağlayıcısına (Google Gemini API — ücretsiz katman) yalnızca öneri üretmek için **zorunlu ve anonimleştirilmiş** alanlar gönderilir. Öğrenci kimliğini veya akademik not geçmişini ifşa edecek hiçbir veri dış servise çıkmaz.

| Veri Alanı | AI'ya Gönderilir mi? | Açıklama / Güvenlik Önlemi |
|---|---|---|
| Hedef metni (≤ 500 karakter) | ✅ Evet (maskelenmiş) | E-posta, telefon ve 11 haneli sayı kalıpları `[GİZLENDİ]` ile maskelenir; `<hedef>` bloğunda veri olarak iletilir (`NFR-12`). |
| İlgi alanı etiketleri | ✅ Evet | Örn. `["yapay-zeka", "veri"]` |
| Sınıf düzeyi (1–4) | ✅ Evet | Tek başına kimlik belirlemez; seviye uyumu için kullanılır. |
| Tamamlanan ve kalınan ders kodları | ✅ Evet | Yalnızca ders kodları (örn. `BIL201`, `MAT102`); **harf notu yok**. |
| Ön filtreden geçen aday dersler | ✅ Evet | İzinli katalog (kod, ad, AKTS, tür, etiket, saat). |
| Dönem kodu ve min/max AKTS sınırı | ✅ Evet | `max_akts` sunucuda kural motorunca hesaplanır; GNO gönderilmez. |
| Öğrenci ID'si, takma ad, danışman bilgisi | ❌ **Hayır** | Kimlik belirleyicidir; `ai_girdi.schema.json` içinde yer almaz. |
| Gerçek ad, soyad, TC kimlik, e-posta, telefon | ❌ **Hayır** | Veri tabanı şemasında dahi bulunmaz (`NFR-03`). |
| Harf notları ve GNO | ❌ **Hayır** | Hassas akademik veridir; AKTS sınırı kural motorundan sayısal olarak verilir. |
| Ham prompt ve ham LLM yanıtı | ❌ **Veri tabanında saklanmaz** | Yalnızca doğrulanmış yapılandırılmış öneri saklanır (`FR-08.2`). |

---

## 3. İki Aşamalı Doğrulama ve Kural Motoru Güvencesi (`NFR-04`)

1. **Ön Filtre (LLM Çağrısı Öncesi):** Kural motoru (`server/src/rules/`), öğrencinin ön koşullarını sağlamadığı, daha önce geçtiği veya ilgili dönemde açılmayan dersleri eleyerek AI'ya yalnızca geçerli aday ders havuzunu verir.
2. **Yapısal Doğrulama (Zod):** LLM'den dönen JSON çıktısı `ai_cikti.schema.json` kurallarına göre sunucuda `zod` ile doğrulanır. Şema hatasında en fazla **1 kez** yeniden deneme yapılır; ikinci deneme de başarısızsa çıktı kullanıcıya gösterilmez (`SEMA` hatası).
3. **Son Doğrulama (LLM Çağrısı Sonrası):** Prompt enjeksiyonu (`NFR-12`) veya model halüsinasyonu (ör. katalogda olmayan `BIL999` dersi) ihtimaline karşı her öneri öğesi yeniden deterministik kural motorundan geçer:
   - **`✅ Uygun` (`UYGUN`):** Kural ihlali yoktur; kullanıcı onaylarsa plana eklenebilir.
   - **`⚠️ Uyarı` (`UYARI`):** Yumuşak kural uyarısı vardır (ör. alt AKTS veya yoğunluk); kullanıcı bilgilendirilerek seçebilir.
   - **`⛔ Kural İhlali` (`ENGEL`):** Ön koşul eksikliği (`KR-01`), katalog dışı ders (`KR-08`), saat çakışması (`KR-04`) veya AKTS aşımı (`KR-02`) vardır. Arayüzde seçim kutusu **pasiftir** ve sunucu tarafında plana ekleme reddedilir (`AC-05`).
4. **Plan Kayıt Aşamasında Tekrar Denetim:** Kullanıcı kabul veya düzenleme yaptıktan sonra dönem planına eklenen dersler `PUT /api/planlar` üzerinden kural motoruyla yeniden doğrulanır (`FR-05.4`).

---

## 4. Hata ve Kesinti Durumlarında Sistem Davranışı (`FR-09`, `NFR-05`, `AC-06`)

AI servisi herhangi bir nedenle başarısız olduğunda sistem çökmez, teknik yığın izi (stack trace) veya API anahtarı asla istemciye gönderilmez ve öğrenci **Dönem Planı** ekranında manuel planlamaya kesintisiz devam eder.

| Hata Kodu | Tetikleyici Durum | Kullanıcıya Gösterilen Mesaj | Sistem Davranışı |
|---|---|---|---|
| `ZAMAN_ASIMI` | 15 sn içinde yanıt yok | "AI servisi şu anda yanıt vermiyor. Planınızı manuel olarak oluşturabilirsiniz." | `AI_Oneri` tablosuna `HATA` kaydı düşülür; yeniden deneme yapılmaz. |
| `AG_HATASI` | Bağlantı / DNS hatası | Aynı Türkçe mesaj + "Manuel Dönem Planına Git" bağlantısı | Yeniden deneme yok; `HATA` kaydı; manuel akış açık. |
| `YOGUN` | Sağlayıcı yoğun (HTTP 503) | "Google'ın AI servisi şu anda yoğun. Yaklaşık yarım dakika sonra tekrar deneyin…" + aynı bağlantı | 1, 2 ve 3 sn arayla yeniden denenir; 15 sn içinde toplam en fazla 4 istek. Sonra `HATA (AG_HATASI)` kaydı. |
| `KOTA` | HTTP 429 / sağlayıcı limiti | "AI kullanım sınırına ulaşıldı. Daha sonra tekrar deneyin." | Ek istek gönderilmez; `HATA` kaydı. |
| `YETKI` | Eksik veya geçersiz API anahtarı | "AI önerisi geçici olarak kullanılamıyor." | Anahtar loglanmaz; uygulama çalışmaya devam eder. |
| `SEMA` | Bozuk JSON / şema dışı çıktı | "AI'dan anlaşılır bir yanıt alınamadı." | 1 yeniden deneme sonrası `HATA` kaydı. |
| `BOS_ONERI` | Boş liste veya tüm öğeler ⛔ | "Mevcut kurallara uygun bir öneri üretilemedi." | `BOS` kaydı; manuel planlama önerilir. |
| `GUNLUK_SINIR` | Öğrenci başına günde >20 istek | "Bugünkü AI öneri hakkınızı kullandınız." | Sağlayıcı çağrılmaz (`NFR-08`). |
| `AI_KAPALI` | `AI_PROVIDER` boş bırakılmış | "AI önerisi bu ortamda kapalı." | Manuel planlama tam kapasite çalışır (`NFR-05`). |

---

## 5. Kullanıcı Deneyimi Ekranları ve Şeffaflık Unsurları (`FR-07`, `NFR-06`)

`client/src/views/AiOnerilerView.vue` ekranı aşağıdaki zorunlu şeffaflık ve kontrol bileşenlerini içerir:

1. **Sabit Tavsiye Bandı (`AC-13`):** Ekranın üstünde her zaman *"AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez."* uyarısı yer alır.
2. **Model ve Sürüm İzlenebilirliği (`NFR-10`):** Öneri özetinde `model_adi`, `model_surumu`, `prompt_surumu` ve `belirsizlik` düzeyi (`DUSUK` / `ORTA` / `YUKSEK`) açıkça gösterilir.
3. **Açıklanabilirlik (`FR-07.5`, `NFR-06`):** Her ders kartında Türkçe **gerekçe** ve **"Bu öneride kullanılan bilgiler"** (ör. "Hedefiniz", "İlgi: yapay zeka", "Tamamlanan: BIL307") etiketleri listelenir.
4. **Gizlilik Bilgilendirmesi:** *"Hangi verilerim AI'a gönderiliyor?"* düğmesi ile gönderilen/gönderilmeyen veri özeti doğrudan arayüzden okunabilir.
5. **İnsan Kontrolü (`FR-07.3`):** Kullanıcı her öneri için üç açık karardan birini verir:
   - **✓ Tümüyle Kabul Et** *(yalnızca ⛔ olmayan öğeler plana eklenir; plan geneli ENGEL varsa pasifleşir)*
   - **✎ Düzenle (Seçilenleri Ekle)** *(öğe bazlı checkbox seçimi; ⛔ öğeler kilitli)*
   - **✕ Tümüyle Reddet** *(plana hiçbir ders eklenmez, karar kaydedilir)*

### Arayüz Görselleri (Masaüstü `1440px` & Mobil `360px`)

- **AI Öneriler Ekranı (`AiOnerilerView.vue`):**
  ![AI Öneriler Ekranı](tasarim/wireframes/04-ai-oneri.svg)
- **Manuel Planlama Yedek Akışı (`DonemPlaniView.vue`):**
  ![Dönem Planı Ekranı](tasarim/wireframes/03-donem-plani.svg)

---

## 6. Bilinen Sınırlamalar

- **Resmî karar değildir:** Sistem yalnızca ders planlama desteği sunar; gerçek kayıt yenileme, şube/kontenjan kontrolü veya resmî danışman onayı yapmaz.
- **Ücretsiz katman veri ve kota koşulları:** Google Gemini API ücretsiz katmanı kullanıldığından hız/kota sınırları düşüktür ve ücretsiz katman politikası gereği gönderilen içerik sağlayıcı tarafından ürün geliştirmede kullanılabilir. Bu nedenle sistemde **yalnızca sentetik ve asgari veri** kullanılır (`NFR-03`, `NFR-09`).
- **Halüsinasyon ve dil modeli belirsizliği:** LLM'ler zaman zaman katalog dışı ders kodu veya çakışan saat önerebilir. Bu risk iki aşamalı kural doğrulamasıyla (ön filtre + son doğrulama) kontrol altında tutulur; kural dışı hiçbir öneri plana eklenemez.
- **Çevrimdışı / AI kesintisi:** İnternet veya sağlayıcı kesintisinde AI önerileri geçici olarak devre dışı kalır; akademik geçmiş ve dönem planlama işlevleri kesintisiz çalışmaya devam eder.
