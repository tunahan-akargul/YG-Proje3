# Canlı Demo Senaryosu ve Yedek Akış

> **Görev:** P3-22 (#43) · **Sorumlu:** Oğuzhan İnce (Dokümantasyon/Sunum) + Tüm Ekip
> **Risk Önlemi:** `R-01` (AI kesintisi), `R-10` (Demo ortamı hazırlığı) · **Hedef Süre:** ~9 dakika · **Adımların denendiği tarih:** 30.12.2026

---

## 1. Demo Öncesi Hazırlık (1 Gün Önce — `R-10`)

- [ ] Temiz kurulum provası yapıldı ve süresi ölçüldü (hedef en fazla 15 dakika, `NFR-13`).
- [ ] `server/.env` içinde `AI_PROVIDER=gemini`, demo için ayrı bir `AI_API_KEY` ve `PLANLAMA_DONEMI=2027-BAHAR` var. `AI_MODEL` boş.
- [ ] `SEED_PAROLA` değeri sunumu yapan kişide var. Parola yansıtılan ekranda açılmadı.
- [ ] `http://localhost:3000/api/health` → `{"status":"ok","database":"up"}` dönüyor.
- [ ] `ogr_cem` ve `ogr_ada` için 2027-BAHAR planı boş.
- [ ] AI önerisi aynı gün bir kez denendi.
- [ ] Yedek ekran kaydı hazır.

> **Dikkat:** Dönem Planı ve AI Öneriler ekranları `PLANLAMA_DONEMI` ile açılır. **2027-BAHAR** görünmüyorsa bu ayarı kontrol edip uygulamayı yeniden başlatın.

---

## 2. Ana Demo Akışı

Her bölüm farklı bir hesapla yapılır. Hesap değiştirmek için menüden **Çıkış yap**'a basıp yeniden giriş yapın.

### Bölüm A — Giriş ve Akademik Geçmiş (~1,5 dk) · `ogr_bora`
1. Giriş yapın. Panoda **API: çalışıyor** ve **Veri tabanı: bağlı** yazdığını gösterin.
2. **Akademik Geçmiş:** GNO **1.28**, tamamlanan AKTS **41**, üst sınır **24 AKTS**.
3. 2025-GUZ `FIZ101 (FF)` satırındaki *"Önceki deneme"* notunu ve geçerli son notun **DC** olduğunu gösterin (`AC-18`).
4. Listede yalnızca kendi kaydının bulunduğunu belirtin (`AC-12`). Pencereyi daraltıp mobil menüyü gösterin (`NFR-01`).

### Bölüm B — Dönem Planı ve Kural Motoru (~2,5 dk) · `ogr_cem`
1. **Dönem Planı**'nı açın; dönem **2027-BAHAR** olmalıdır.
2. `BIL102`, `MAT102` ve `FIZ102` derslerini ekleyin.
3. **ENGEL · KR-01** uyarısını (*"FIZ102 için ön koşul eksik: FIZ101."*) ve pasif **Planı Kesinleştir** düğmesini gösterin (`AC-02`).
4. **Taslak Kaydet**'e basın, sayfayı yenileyin. Üç ders geri gelir (`AC-01`).
5. `FIZ102`'yi çıkarın. ENGEL kalkar; 12 AKTS için **UYARI · KR-03** kalır. Uyarının kesinleştirmeyi engellemediğini söyleyip **Planı Kesinleştir**'e basın.

### Bölüm C — AI Önerisi (~3 dk) · `ogr_ada`
1. **Profil**'de öğrencinin hedefini ve ilgi alanlarını gösterin (`FR-01`). Sonra **AI Öneriler**'i açın; dönem **2027-BAHAR** olmalıdır. Sabit tavsiye etiketini gösterin (`AC-13`).
2. *"Hangi verilerim AI'a gönderiliyor?"* kutusunu açın (`NFR-09`).
3. **Yeni AI Önerisi Al**'a basın. Yanıt 15 saniyeye kadar sürebilir.
4. Gerekçeyi, *"Bu öneride kullanılan bilgiler"* bölümünü, belirsizliği ve kural rozetlerini gösterin (`AC-04`).
5. **Düzenle** ile seçili dersleri plana ekleyin.
6. **Örnek Öneriyle Önizle**'ye basıp `⛔ Kural İhlali` olan BIL999'un seçilemediğini gösterin (`AC-05`). Bunun **hazır bir örnek** olduğunu söyleyin; gerçek model değerlendirmede kural dışı ders önermedi.

Dersler her seferinde aynı olmayabilir; belirli bir dersi önceden söz vermeyin.

### Bölüm D — Danışman Görünümü (~1 dk) · `dan_aksoy`
1. **Danışman** ekranında yalnızca `ogr_ada`, `ogr_bora` ve `ogr_ece` listelenir (`AC-11`).
2. `ogr_ada` için **İncele**'ye basın. Az önce eklenen planı ve AI öneri geçmişini gösterin; düzenleme düğmesi yoktur.

---

## 3. AI Yanıt Vermezse (`AC-06`, `R-01`)

Google'ın ücretsiz katmanı yoğun olabilir; 30.12.2026'da istekler sık sık yanıtsız kaldı. Uygulama yoğunlukta 15 saniye içinde en fazla 4 kez dener. Sunumdan önce başarılı bir öneri alın; **Öneri Geçmişi**'nden **Aç** ile gösterilebilir.

1. Hata çıkarsa bunu gösterin: teknik ayrıntı yok, Türkçe mesaj ve **Manuel Dönem Planına Git →** düğmesi var.
2. Bir kez daha deneyin. Yine olmazsa **Öneri Geçmişi**'ndeki kayıtlı öneriyi açın veya **Örnek Öneriyle Önizle** ile kartları gösterin ve bunun hazır örnek olduğunu söyleyin.
3. **Dönem Planı**'na geçip ders ekleyin ve kaydedin. Planlama AI olmadan çalışır (`NFR-05`).
4. İnternet tümüyle yoksa yedek ekran kaydını kullanın.

Kesintiyi bilerek göstermek için `server/.env` içinde `AI_PROVIDER=` boş bırakılır ve **uygulama yeniden başlatılır**. `OTURUM_ANAHTARI` boşsa yeniden giriş gerekir.
