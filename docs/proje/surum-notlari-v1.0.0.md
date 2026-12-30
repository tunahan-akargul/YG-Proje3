# v1.0.0 Sürüm Notları (taslak)

> **Görev:** P3-24 (#45) · **Durum:** Taslak, 30.12.2026. Etiket henüz oluşturulmadı.
> Bu notlar açık PR'ların (#53, #55, #56, #57, #58, #59) birleşeceğini varsayar. Biri birleşmezse ilgili satır çıkarılır.
> GitHub'a yalnızca aşağıdaki çizginin altı kopyalanır.

---

AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi'nin ilk tam sürümü (Proje 3, Grup 4).

> Yapay zekâ önerileri tavsiyedir; resmî akademik danışmanlık kararının yerine geçmez. Uygulama yalnızca sentetik veriyle çalışır.

## Özellikler

- **Giriş ve yetki:** Öğrenci yalnızca kendi verisini, danışman yalnızca atanmış öğrencilerini görür.
- **Akademik geçmiş:** GNO, tamamlanan AKTS ve dönem AKTS sınırı otomatik hesaplanır; tekrar edilen derste son not geçerlidir.
- **Dönem planı:** Ders ekleme, taslak kaydetme ve kesinleştirme.
- **Kural motoru:** 11 kural (ön koşul, AKTS, saat çakışması ve diğerleri) yapay zekâdan bağımsız denetlenir. Engel varken plan kesinleştirilemez.
- **AI önerileri:** Gerekçeli öneriler kabul edilebilir, düzenlenebilir veya reddedilebilir; kararlar geçmişte saklanır. AI çalışmazsa manuel planlama sürer.
- **Danışman görünümü:** Salt-okunur geçmiş, plan ve öneri geçmişi.
- **Kurulabilir uygulama (bonus):** Son görüntülenen plan çevrim dışı açılır.

## Kurulum

Node.js 22.18+, Docker Desktop ve Git gerekir. Adımlar [README](https://github.com/tunahan-akargul/YG-Proje3/blob/v1.0.0/README.md#readme) dosyasındadır. AI önerileri için `server/.env` dosyasına kendi Gemini anahtarınızı ekleyin; anahtar olmadan diğer her şey çalışır.

## Test durumu

- Sunucu 275, istemci 27 ve uçtan uca 41 test geçti (açık PR'lar birlikte birleştirilerek, 30.12.2026).
- 18 kabul kriterinin 16'sı geçti (AC-16 yalnızca API düzeyinde), 2'si kısmen (AC-04, AC-08).
- Gerçek AI değerlendirmesinde `gemini-3.5-flash-lite` 18 isteğin 12'sine yanıt verdi; önerdiği 33 derste kural dışı veya katalog dışı ders yoktu.

## Bilinen sorunlar

- Hedef ve ilgi alanlarını düzenlemek için profil ekranı yok (yalnızca API).
- Dönem Planı ve AI Öneriler ekranları planlama dönemi yerine listedeki son dönemle açılıyor; dönem elle seçilmeli.
- Ücretsiz Gemini katmanı yoğun saatlerde yanıt vermeyebilir. Uygulama bir kez yeniden dener.
- AI gerekçelerinde bazen Türkçe karakterler eksik olabilir.
- Çevrim dışı kullanım telefonda denenmedi.

## Ekip

Tunahan Akargül · Tarık Kılıç · Ayşe Yurtseven · Oğuzhan İnce
