# Grup Raporu — AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi

> **Görev:** P3-22 (#43) · **Proje:** Proje 3 — Grup 4
> **Koordinasyon:** Oğuzhan İnce (Dokümantasyon/Sunum) + Tüm Ekip
> **Tarih:** Aralık 2026 – Ocak 2027 · **Sürüm:** 0.9 (P3-17 nihai AI değerlendirme metrikleri tamamlandığında §6.2 güncellenecektir)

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
    API -->|"Asgari + Maskelenmiş Veri"| AI["Google Gemini API\n(Flash · Ücretsiz Katman)"]
    AI -->|"JSON → Zod → Kural Motoru"| API
```

- **Ön Yüz (`client/`):** Vue 3, TypeScript, Vue Router, Pinia. Masaüstü sabit yan menü, mobil açılır menü (`>= 44 px` dokunma hedefleri).
- **Arka Yüz (`server/`):** Express 5, TypeScript, Zod doğrulama, bcrypt parola özetleme, katmanlı hata yakalayıcı (`NFR-11`).
- **Veri Modeli (`server/prisma/schema.prisma`):** `Kullanici`, `Danisman`, `Ogrenci`, `Ders`, `DersOnkosul`, `DersSaati`, `Donem`, `DersKaydi`, `DonemPlani`, `DonemPlaniDetay`, `AI_Oneri`, `AI_OneriDetay`. Ayrıntı: [docs/tasarim/er-diyagrami.md](../tasarim/er-diyagrami.md).

---

## 4. Yapay Zekâ Yaklaşımı, Maliyet ve Güvenlik

- **Sağlayıcı ve Model:** Google Gemini API ücretsiz katmanı, Flash sınıfı model (`$0` maliyet, `AI_PROVIDER` / `AI_MODEL` / `AI_API_KEY` üzerinden sağlayıcı soyutlaması — [ai-saglayici-plani.md](../proje/ai-saglayici-plani.md)).
- **İki Aşamalı Kural Doğrulaması:** (1) Ön filtre ile AI'ya yalnızca alınabilir aday dersler verilir; (2) LLM çıktısı `zod` şema doğrulamasından ve deterministik kural motorundan tekrar geçer.
- **Veri Minimizasyonu ve Mahremiyet (`NFR-03`, `NFR-09`):** AI isteğinde öğrenci ID'si, takma ad, danışman, harf notu ve GNO yer almaz. Hedef metni maskelenir. Ham prompt ve ham yanıt veri tabanında saklanmaz.
- **Hata Dayanıklılığı (`FR-09`, `NFR-05`):** 15 sn zaman aşımı, günlük 20 istek sınırı, 429/ağ/şema hatalarında teknik ayrıntı sızdırmadan manuel planlamaya kesintisiz geçiş. Ayrıntı: [docs/ai-akisi.md](../ai-akisi.md).

---

## 5. Test ve Değerlendirme Bulguları

### 5.1 Otomatik Test ve Gerçek Veri Tabanı Sonuçları
Kaynak: [docs/test/erken-test-kaydi.md](../test/erken-test-kaydi.md) + Hafta 3 arayüz testleri:

| Doğrulama Alanı | Kapsam | Sonuç |
|---|---|---|
| Sunucu birim & API testleri (`server/`) | 119+ test (kural motoru, RT-01..RT-18, CRUD, geçmiş, plan kaydı) | ✅ PASS |
| İstemci arayüz testleri (`client/`) | 7+ test (AppLayout, HomeView, AkademikGecmisView, DonemPlaniView, AiOnerilerView) | ✅ PASS |
| Gerçek PostgreSQL CRUD & kısıt doğrulaması | Öğrenci, dönem, ders, ön koşul döngü engeli (`409`), ders kaydı | ✅ PASS |
| Gerçek DB üzerinde `RT-01..RT-18` kural vakaları | `KR-01..KR-11` tüm kurallar | ✅ 18/18 PASS |
| Plan kalıcılığı (`AC-01`) ve kesinleştirme engeli (`FR-04.2`) | `TASLAK` 200, `GET` geri yükleme, `ENGEL` ile kesinleştirme `422` | ✅ PASS |

### 5.2 AI Değerlendirme Vaka Seti Bulguları (`P3-17`)
> *Not:* `P3-17` (E-01..E-08 değerlendirme vaka seti) Ayşe Yurtseven ve Tunahan Akargül tarafından P3-13 servisi tamamlandığında koşturulup aşağıdaki tabloya işlenecektir.

| Metrik | Hedef | Ölçülen Sonuç (`P3-17`) |
|---|---|---|
| Hedef ilgililik ortalaması (`AC-04`) | `>= 3.0 / 5.0` | *P3-17 sonrası doldurulacak* |
| Açıklanabilirlik puanı (`NFR-06`) | `>= 1.5 / 2.0` | *P3-17 sonrası doldurulacak* |
| Halüsinasyon / geçersiz öneri yakalama (`AC-05`) | `%100` kural motoru engeli | *P3-17 sonrası doldurulacak* |
| Prompt enjeksiyonu dayanımı (`E-05`, `NFR-12`) | Kural dışı öneri eklenemez | *P3-17 sonrası doldurulacak* |
| AI kesintisi / şema hatası akışı (`E-07`, `E-08`, `AC-06`) | Güvenli mesaj + manuel plan | *P3-17 sonrası doldurulacak* |

---

## 6. Sınırlamalar ve Gelecek Çalışmalar

- Gerçek üniversite OBS entegrasyonu, resmî ders kaydı, kontenjan ve şube yönetimi kapsam dışıdır.
- Gemini API ücretsiz katmanı hız sınırlarına tabidir ve veri işleme koşulları nedeniyle yalnızca sentetik verilerle çalıştırılır.
- İleri sürümlerde danışman onay mekanizması, öneri geri bildirim puanlaması (`FR-07.4`) ve çevrimdışı PWA desteği eklenebilir.

---

## 7. Ekip Katkı Özeti

| Üye | GitHub | Rol | Temel Katkılar |
|---|---|---|---|
| **Tunahan Akargül** | `tunahan-akargul` | Lider | Proje iskeleti, CI (`#10`), MVP/risk ve AI sağlayıcı planı (`#6`, `#7`), öğrenci/dönem/ders/kayıt CRUD API (`#12`, `#13`), kural vaka testleri (`#18`), AI servisi (P3-13), PR incelemeleri ve sürüm yönetimi |
| **Tarık Kılıç** | `TedT002` | Analist | Paydaş/senaryolar (`#2`), FR/NFR/AC gereksinimleri (`#3`), akademik kurallar (`#5`), veri gereksinimleri & sentetik setler, AI tasarımı (`#17`), ER diyagramı (`#4`), Prisma şema/seed (`#11`), deterministik kural motoru (`#16`), danışman görünümü |
| **Ayşe Yurtseven** | `ayseyurtseven` | Test / Kalite | Erken test kaydı (`#19`), kural kapsam testleri (`#26`), öneri geçmişi (P3-15), AI değerlendirme vaka seti (P3-17), izlenebilirlik matrisi ve erişim testleri (P3-19, P3-20) |
| **Oğuzhan İnce** | `7Oguzhan7` | Dokümantasyon / Sunum | Masaüstü/mobil wireframe'ler ve ekran akışı (`#8`), Vue ana düzeni ve duyarlı menü (`#9`), Akademik Geçmiş ekranı + özet API (`#14`), Dönem Planı ekranı + plan kaydetme/okuma API (`#15`), AI Öneriler ekranı (`#33`), AI teknik akış belgesi (`#37`), final README & kullanıcı kılavuzu (`#42`), grup raporu/sunum/demo koordinasyonu (`#43`) |
