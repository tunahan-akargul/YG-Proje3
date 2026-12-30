# Kullanıcı Kılavuzu

> **Görev:** P3-21 (#42) · **Sorumlu:** Oğuzhan İnce (Dokümantasyon/Sunum)
> **İlgili Gereksinimler:** `FR-03`, `FR-04`, `FR-05`, `FR-07`, `FR-10`, `NFR-01`, `NFR-05`, `NFR-13`, `AC-08`

Bu kılavuz, **AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi**'nin öğrenci ve danışman gözünden adım adım kullanımını, örnek senaryoları ve yapay zekâ sınırlamalarını açıklar.

---

## 1. Başlangıç ve Navigasyon

Uygulamayı yerel ortamda başlattıktan sonra (`npm run dev`) tarayıcıda `http://localhost:5173` adresini açın.

- **Masaüstü (`>= 1024 px`):** Sol yan menüden **Pano**, **Profil**, **Akademik Geçmiş**, **Dönem Planı**, **AI Öneriler** ve **Danışman** sayfaları arasında geçiş yapılır.
- **Mobil (`360 px`):** Sağ üstteki `☰` menü düğmesi ile yan menü açılır; tüm düğme ve form alanları dokunmatik kullanım için `>= 44 px` yüksekliğindedir.

![Öğrenci Panosu](tasarim/wireframes/01-ogrenci-panosu.svg)

---

## 2. Örnek Öğrenci Senaryosu

### Profili Düzenleme (`/profil`)
1. Takma adınızı, sınıfınızı, hedefinizi (10–500 karakter) ve ilgi alanlarınızı düzenleyip **Kaydet**'e basın (`FR-01`).
2. Hedef ve ilgi alanları sonraki AI önerilerinde kullanılır. Gerçek adınızı veya kişisel bilgi yazmayın.

### Adım 1 — Akademik Geçmişi İnceleme (`/akademik-gecmis`)
1. Menüden **Akademik Geçmiş** ekranını açın; giriş yaptığınız öğrencinin kayıtları gelir (ör. `ogr_bora`).
2. Özet kartlarda **GNO (`1.28`)**, **Tamamlanan AKTS (`41`)**, **Dönem AKTS Üst Sınırı (`24 AKTS`)** ve **Planlanan AKTS** değerlerini görün.
3. **Tümü / Geçilenler / Kalanlar** filtreleriyle dersleri süzün.
4. Tekrar alınan derslerde (ör. `FIZ101`: `2025-GUZ FF` → `2026-GUZ DC`) **son notun geçerli** kabul edildiğini ve eski denemenin *"Önceki deneme"* olarak işaretlendiğini doğrulayın.
5. Sayfa altındaki **Planlanan Dersler** bölümünde kayıtlı taslak/kesinleşmiş dönem planlarını geçmişten ayrı olarak inceleyin.

![Akademik Geçmiş](tasarim/wireframes/02-akademik-gecmis.svg)

### Adım 2 — Manuel Dönem Planı Oluşturma ve Kural Denetimi (`/donem-plani`)
> Bu ekran **AI servisi kapalıyken de** tüm özellikleriyle çalışır (`NFR-05`).

1. `ogr_cem` ile giriş yapın. Ekran planlama dönemiyle (**2027 Bahar**; `server/.env` içindeki `PLANLAMA_DONEMI`) açılır.
2. Sol sütundaki **Ders Kataloğu**'ndan arama yapın ve `+ Ekle` düğmesiyle ders ekleyin (ör. `BIL102`, `MAT102`, `FIZ102`).
3. Sağ sütundaki **Kural Denetimi** alanında (telefonda alttaki **Planı gör** düğmesiyle açılır) anlık uyarıları izleyin:
   - `FIZ101` dersinden kaldığı için `FIZ102` seçildiğinde **`ENGEL · KR-01`** uyarısı çıkar (`AC-02`).
   - Toplam AKTS üst sınırı aşıldığında **`ENGEL · KR-02`** uyarısı çıkar (`AC-03`).
4. **Taslak Kaydet** düğmesine tıklayın — `ENGEL` olsa bile taslak kaydedilir. Sayfayı yenilediğinizde (`F5`) plan veri tabanından birebir geri yüklenir (`AC-01`).
5. `FIZ102` dersini çıkarıp `ENGEL` kalmadığında **Planı Kesinleştir** düğmesi aktif olur ve plan `KESINLESTIRILDI` durumuna geçer.

![Dönem Planı](tasarim/wireframes/03-donem-plani.svg)

### Adım 3 — AI Önerisi Alma ve Karar Verme (`/ai-oneriler`)
1. Üstteki sabit uyarı bandını okuyun: **"AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez."**
2. **Yeni AI Önerisi Al** düğmesine tıklayın (AI servisi kapalıysa güvenli Türkçe hata mesajı ve **Manuel Dönem Planına Git →** bağlantısı görünür; ayrıca **Örnek Öneriyle Önizle** düğmesiyle arayüz akışı test edilebilir).
3. Her öneri kartında:
   - **Gerekçe** metnini ve **"Bu öneride kullanılan bilgiler"** etiketlerini inceleyin (`NFR-06`).
   - Kural motoru rozetini kontrol edin: `✅ Uygun`, `⚠️ Uyarı` veya `⛔ Kural İhlali` (`⛔` olan dersin seçim kutusu kilitlidir — `AC-05`).
4. Aşağıdaki üç seçenekten birini uygulayın:
   - **✓ Tümüyle Kabul Et:** Tüm uygun dersler dönem planına taslak olarak eklenir.
   - **✎ Düzenle:** Yalnızca işaretlediğiniz uygun dersler plana eklenir.
   - **✕ Tümüyle Reddet:** Öneri reddedilir, planınız değişmez.

![AI Öneriler](tasarim/wireframes/04-ai-oneri.svg)

---

## 3. Örnek Danışman Senaryosu (`/danisman`)

1. Danışman hesabıyla (ör. `dan_aksoy`) **Danışman** ekranını açın.
2. Yalnızca size atanmış öğrencilerin (`ogr_ada`, `ogr_bora`, `ogr_ece`) listelendiğini görün (`FR-10.1`).
3. Bir öğrencinin detayını açtığınızda akademik geçmişini, aktif dönem planını, kural motoru ihlallerini ve AI öneri geçmişini **salt-okunur** olarak inceleyin (`FR-10.2`). Danışman oturumunda öğrenci planını değiştirme düğmesi bulunmaz.

![Danışman Ekranı](tasarim/wireframes/05-danisman-ekrani.svg)

---

## 4. Yapay Zekâ Sınırlamaları ve Sık Sorulan Sorular

- **AI önerisi yanlış bir ders önerebilir mi?** Evet; dil modelleri zaman zaman katalog dışı veya ön koşulu eksik ders önerebilir. Bu yüzden her çıktı deterministik kural motorundan geçer ve geçersiz öneriler `⛔` ile engellenir.
- **Kişisel verilerim AI'ya gidiyor mu?** Hayır. Öğrenci kimliği, takma ad, harf notu ve GNO hiçbir zaman AI servisine gönderilmez. Ayrıntı için bkz. [AI Teknik Akışı](ai-akisi.md).
- **AI çalışmazsa ders planı yapabilir miyim?** Evet. **Dönem Planı** ve **Akademik Geçmiş** ekranları yapay zekâdan tamamen bağımsız çalışır.
