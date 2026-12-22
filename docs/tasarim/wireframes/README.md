# Wireframe Tasarımları ve Ekran Akışı

> **Görev:** P3-06 (#8) · **Sorumlu:** Oğuzhan İnce (Dokümantasyon/Sunum)
> **İlgili Gereksinimler:** `FR-03`, `FR-04`, `FR-07`, `FR-10`, `NFR-01`, `NFR-05`, `NFR-06`

Bu klasör, **AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi** için hazırlanan masaüstü (`1440 px`) ve mobil (`360 px`) wireframe görsellerini ve ekranlar arası geçiş akışını içerir.

## 1. Ekran Akışı Diyagramı

```mermaid
flowchart TD
    Giris["Giriş / Rol Seçimi (OGRENCI / DANISMAN)"] --> Pano["1. Öğrenci Panosu (/)"]
    Giris --> Danisman["5. Danışman Ekranı (/danisman)"]

    Pano --> Gecmis["2. Akademik Geçmiş (/akademik-gecmis)"]
    Pano --> Plan["3. Dönem Planı (/donem-plani)"]
    Pano --> Ai["4. AI Öneriler (/ai-oneriler)"]

    Gecmis -->|"Planlanan dersleri düzenle"| Plan
    Plan -->|"Ders ekle / çıkar"| Kural["Deterministik Kural Motoru\n(POST /api/planlar/dogrula)"]
    Kural -->|"ENGEL yok"| Kesinlestir["Planı Kesinleştir (KESINLESTIRILDI)"]
    Kural -->|"ENGEL / UYARI var"| Taslak["Taslak Kaydet (TASLAK)"]
    Plan -->|"İsteğe bağlı tavsiye al"| Ai

    Ai -->|"AI tavsiyesidir etiketi +\nKural kontrolü (✅ / ⚠️ / ⛔)"| Karar{"Kullanıcı Kararı"}
    Karar -->|"Tümüyle Kabul"| Plan
    Karar -->|"Düzenle (Öğe Bazlı)"| Plan
    Karar -->|"Tümüyle Reddet"| Pano
    Ai -->|"AI Hatası / Kesinti (NFR-05)"| Plan

    Danisman -->|"Atanmış öğrenci seç"| Detay["Salt-Okunur Öğrenci Detayı\n(Geçmiş, Plan, Kural, AI Geçmişi)"]
```

## 2. Duyarlı Tasarım (Responsive) Kırılım Noktaları (`NFR-01`)

| Görünüm | Genişlik | Navigasyon | İçerik Düzeni |
|---|---|---|---|
| **Masaüstü** | `>= 1024 px` (`1440 px` hedef) | Sabit sol yan menü (`240 px`) + üst bilgi çubuğu | Çok sütunlu kartlar, yan yana katalog ve plan paneli |
| **Tablet** | `768 px – 1023 px` | Daraltılabilir üst/yan menü | 2 sütunlu özet kartlar, yatay kaydırmasız tablo |
| **Mobil** | `360 px – 767 px` | Üst başlık + açılır hamburger menü (`>= 44 px` dokunma hedefi) | Tek sütunlu kart yığını, yatay kaydırma yok |

## 3. Ekran Wireframe'leri (Masaüstü & Mobil)

### 3.1 Öğrenci Panosu (`/`)
![Öğrenci Panosu Wireframe](./01-ogrenci-panosu.svg)

### 3.2 Akademik Geçmiş (`/akademik-gecmis` — `FR-03`)
![Akademik Geçmiş Wireframe](./02-akademik-gecmis.svg)

### 3.3 Dönem Planı (`/donem-plani` — `FR-04`, `NFR-05`)
![Dönem Planı Wireframe](./03-donem-plani.svg)

### 3.4 AI Öneriler (`/ai-oneriler` — `FR-07`, `NFR-04`, `NFR-06`)
- Her öneri ekranında sabit **"AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez."** uyarısı bulunur.
- Her önerilen ders deterministik kural motorundan geçer (`✅ Uygun`, `⚠️ Uyarı`, `⛔ Kural İhlali`).
- Kullanıcı **Tümüyle Kabul**, **Düzenle (Öğe Bazlı)** veya **Tümüyle Reddet** seçeneklerinden birini uygular.

![AI Öneriler Wireframe](./04-ai-oneri.svg)

### 3.5 Danışman Ekranı (`/danisman` — `FR-10`)
- Danışman yalnızca kendisine atanmış öğrencileri **salt-okunur** olarak görüntüler; düzenleme düğmeleri yer almaz.

![Danışman Ekranı Wireframe](./05-danisman-ekrani.svg)

## 4. Gereksinim İzlenebilirliği

| Ekran | Dosya | Karşılanan Gereksinimler |
|---|---|---|
| Öğrenci Panosu | `01-ogrenci-panosu.svg` | `FR-01`, `FR-03.3`, `NFR-01` |
| Akademik Geçmiş | `02-akademik-gecmis.svg` | `FR-03.1`, `FR-03.2`, `FR-03.3`, `FR-03.4`, `NFR-01` |
| Dönem Planı | `03-donem-plani.svg` | `FR-04.1`, `FR-04.2`, `FR-05.3`, `NFR-01`, `NFR-05` |
| AI Öneriler | `04-ai-oneri.svg` | `FR-06`, `FR-07.1`, `FR-07.2`, `FR-07.3`, `FR-07.5`, `NFR-04`, `NFR-06` |
| Danışman Ekranı | `05-danisman-ekrani.svg` | `FR-10.1`, `FR-10.2`, `FR-10.3`, `NFR-01` |
