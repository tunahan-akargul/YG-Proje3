# Paydaşlar, Kullanıcı Profilleri ve Kullanım Senaryoları

> **Görev:** P3-01 (#2) · **SDLC:** Gereksinim analizi · **Rol:** Analist (Tarık Kılıç)
> **Doğrulama ölçütü:** Roller, ihtiyaç ve amaç açık; varsayımlar işaretli.
> **İlgili gereksinimler:** FR-01, FR-10 · NFR-03
> **Sürüm:** 0.2 · **Durum:** Ekip incelemesine hazır

Bu dokümanda varsayımlar **[V-xx]** etiketiyle işaretlidir ve [§7](#7-varsayımlar)'de ayrıca listelenmiştir. Tam liste: [sozluk-varsayimlar-acik-sorular.md](sozluk-varsayimlar-acik-sorular.md).

> 🔒 **Kişisel veri yok (NFR-03):** Bu dokümandaki tüm personalar ve örnekler `veri/ogrenciler.json` içindeki **sentetik** kayıtlardır. "Ada", "Bora", "Deniz", "Danışman Aksoy" gibi adlar takma ad (`ogr_ada`, `dan_aksoy` …) karşılığı olan kurgusal karakterlerdir; gerçek kişilerle ilgisi yoktur. Ad-soyad, öğrenci numarası, TC kimlik no, e-posta veya telefon kullanılmamıştır.

---

## 1. Problem tanımı

Öğrenciler dönem ders planlarını hazırlarken şu bilgileri birlikte değerlendirmek zorunda:
- aldıkları ve başardıkları dersler,
- ön koşul zincirleri,
- dönem AKTS sınırı,
- ders saatlerindeki çakışmalar,
- uzun vadeli kariyer veya akademik hedefleri.

Bu bilgiler genellikle dağınık durur. Akademik danışmanın da her öğrenciye ayıracak zamanı sınırlıdır.

**Çözüm önerisi:** Öğrenci kendi akademik profilini ve dönem planını yönetir. Plan, **deterministik bir kural motoru** ile kontrol edilir (ön koşul, AKTS, çakışma). Buna ek olarak **yapay zekâ**, öğrencinin hedefine göre **gerekçeli ve düzenlenebilir ders/öğrenme önerileri** üretir. AI önerileri bağlayıcı değildir, yalnızca tavsiyedir. Kurala aykırı bir öneri sisteme kabul edilmez.

## 2. Paydaş listesi

| ID | Paydaş | Tür | Sistemle ilişkisi | Temel ihtiyaç / beklenti | Etki | İlgi |
|----|--------|-----|-------------------|--------------------------|------|------|
| PD-01 | **Öğrenci** | Birincil kullanıcı | Profil, akademik geçmiş, dönem planı, AI önerisi | Kurallara uygun, hedefine yakın bir planı hızlıca hazırlamak; neden o derslerin önerildiğini anlamak | Yüksek | Yüksek |
| PD-02 | **Akademik danışman** | Birincil kullanıcı | Atanmış öğrencilerin planlarını ve AI öneri geçmişini görür; ders kataloğunu yönetir [V-03] | Öğrencinin durumunu tek ekranda görmek; riskli planları (AKTS aşımı, eksik ön koşul) fark etmek; AI'ın ne önerdiğini ve öğrencinin ne karar verdiğini izlemek | Yüksek | Orta |
| PD-03 | **Bölüm / öğrenci işleri** | Dolaylı paydaş | Ders kataloğu ve akademik kuralların gerçek dünyadaki sahibi | Kuralların doğru uygulanması; sistemin resmî kayıt sistemi gibi algılanmaması | Orta | Düşük |
| PD-04 | **Öğretim elemanı (proje değerlendiricisi)** | Proje paydaşı | Ürünü, kodu, GitHub kanıtlarını ve demoyu değerlendirir | Web + veri tabanı + AI zincirinin çalıştığını görmek; izlenebilirlik; güvenlik ve etik uyum | Yüksek | Yüksek |
| PD-05 | **Geliştirme ekibi** (Lider, Analist, Geliştiriciler, Test/Kalite, Dokümantasyon) | İç paydaş | Sistemi tasarlar, geliştirir ve test eder | Net gereksinim ve kabul kriterleri; ölçülebilir hedefler; dengeli görev dağılımı | Yüksek | Yüksek |
| PD-06 | **AI servis sağlayıcısı** (harici API veya yerel model) | Dış sistem | Öneri üretimi | Kota ve maliyet sınırları; veri gönderim koşulları | Orta | Düşük |

> **Not:** PD-03 ve PD-06 sistemi doğrudan kullanmaz. Ancak gereksinimlere kısıt getirirler: kuralların "örnek" olarak etiketlenmesi (NFR), veri minimizasyonu ve maliyet sınırı.

## 3. Kullanıcı profilleri (persona)

Personalar `veri/ogrenciler.json` içindeki **sentetik** öğrencilerle eşleşir. Böylece test ve demo aynı karakterler üzerinden yürür.

### Persona A — "Ada" (OGR-001): Hedef odaklı başarılı öğrenci
- 3. sınıf, GNO 3.60, Yapay Zekâya Giriş dersini tamamlamış.
- **Hedef:** Yapay zekâ / makine öğrenmesi alanında uzmanlaşıp yüksek lisans yapmak.
- **İhtiyaç:** Hedefine en çok katkı sağlayacak seçmeli dersleri bulmak, yüksek AKTS sınırını (35) verimli kullanmak.
- **Acı noktası:** Hangi seçmelinin hangi zincire açıldığını tek tek bulmak zorunda kalmak.

### Persona B — "Bora" (OGR-002): Sınamalı (düşük GNO) öğrenci
- 2. sınıf, GNO 1.28, üç bahar dersinden kalmış (MAT102, MAT104, ING102).
- **Hedef:** Ortalamasını yükseltmek.
- **İhtiyaç:** Düşük AKTS sınırını (24) aşmayan, kaldığı dersleri önceliklendiren gerçekçi bir plan.
- **Acı noktası:** Fazla ders seçip yeniden başarısız olma riski.

### Persona C — "Deniz" (OGR-004): Mezuniyet aşamasındaki öğrenci
- 4. sınıf, 139 AKTS tamamlamış, Bitirme Projesi I'i bitirmiş.
- **Hedef:** Full-stack web geliştirici olmak.
- **İhtiyaç:** Bitirme Projesi II ve web odaklı seçmelilerle son dönemi çakışmasız planlamak.

### Persona D — "Danışman Aksoy" (DAN-001): Akademik danışman
- Birden fazla öğrencinin danışmanı (OGR-001, OGR-002, OGR-005).
- **İhtiyaç:** Öğrencilerinin planlarını, kural ihlallerini ve AI öneri geçmişini hızlıca görmek; riskli öğrenciyi (Bora) fark etmek.
- **Acı noktası:** Görüşme öncesinde öğrencinin geçmişini farklı yerlerden toplamak.

## 4. Kullanım senaryoları (ana senaryolar)

Eylem planı en az 3 senaryo istiyor. Aşağıda 3 ana senaryo ve 1 zorunlu hata/alternatif senaryo var.

### KS-01 — Öğrenci manuel dönem planı oluşturur ve kural kontrolü alır
| Alan | Açıklama |
|------|----------|
| Aktör | Öğrenci (Persona B — Bora) |
| Ön koşul | Öğrenci giriş yapmış; akademik geçmişi sistemde kayıtlı |
| Tetikleyici | Öğrenci "2027-Bahar için yeni plan" oluşturur |
| Ana akış | 1. Sistem dönemde açılan dersleri listeler. 2. Öğrenci dersleri plana ekler. 3. Her ekleme/çıkarmada kural motoru planı yeniden kontrol eder. 4. Sistem toplam AKTS / üst sınır göstergesini ve ihlalleri (ENGEL/UYARI) gösterir. 5. Öğrenci planı taslak olarak kaydeder. 6. ENGEL yoksa planı kesinleştirir. |
| Alternatif akış | 3a. Toplam AKTS 24'ü aşarsa KR-02 ENGEL olarak işaretlenir ve "Kesinleştir" pasifleşir. 3b. Kaldığı ve bu dönem açılan bir ders planda yoksa KR-10 UYARI gösterilir. |
| Son koşul | Plan veri tabanında saklanır. Sayfa yenilendiğinde aynı plan geri yüklenir (AC-01). |
| İlgili FR | FR-03, FR-04, FR-05 |

### KS-02 — Öğrenci AI'dan hedefe uygun ders önerisi alır ve karar verir
| Alan | Açıklama |
|------|----------|
| Aktör | Öğrenci (Persona A — Ada), AI servisi |
| Ön koşul | Öğrencinin hedefi profilinde tanımlı; dönem seçilmiş |
| Tetikleyici | Öğrenci plan ekranında "AI önerisi al" düğmesine basar |
| Ana akış | 1. Sistem AI'a yalnızca asgari veriyi gönderir: hedef, tamamlanan ders kodları, uygun aday dersler, AKTS sınırları. Kimlik bilgisi gönderilmez. 2. AI; önerilen dersleri, her biri için gerekçeyi, kullanılan girdileri ve belirsizlik düzeyini döner. 3. Sistem her öneriyi **kural motorundan geçirir**. 4. Öneriler "**Tavsiye — resmî danışmanlık kararı değildir**" etiketiyle gösterilir. 5. Öğrenci önerinin tamamını kabul eder, reddeder ya da tek tek ders ekleyip çıkararak düzenler. 6. Öğrenci isterse 1–5 puan ve yorumla geri bildirim verir. 7. Öneri, model/sürüm bilgisi ve öğrencinin kararı kaydedilir. |
| Alternatif akış | 3a. AI katalogda olmayan bir ders (ör. BIL999) veya ön koşulu eksik bir ders önerirse bu öğe "Kural ihlali — önerilemez" olarak işaretlenir ve plana eklenemez (AC-05). 2a. AI çıktısı şemaya uymuyorsa bir kez yeniden denenir; yine uymazsa KS-04'e geçilir. |
| Son koşul | AI önerisi ve kullanıcı kararı geçmişte görülebilir (AC-07). |
| İlgili FR | FR-06, FR-07, FR-08 |

### KS-03 — Danışman öğrencisinin planını ve AI öneri geçmişini inceler
| Alan | Açıklama |
|------|----------|
| Aktör | Danışman (Persona D) |
| Ön koşul | Danışman giriş yapmış; öğrenciler kendisine atanmış |
| Tetikleyici | Danışman "Öğrencilerim" listesini açar |
| Ana akış | 1. Sistem atanmış öğrencileri plan durumu ve ihlal sayısıyla listeler. 2. Danışman bir öğrenciyi seçer. 3. Akademik geçmişi, GNO'yu, güncel planı ve kural kontrol sonucunu görür. 4. AI öneri geçmişini (tarih, öneri, gerekçe, model, öğrenci kararı) görür. |
| Alternatif akış | 1a. Danışman kendisine atanmamış bir öğrencinin sayfasına doğrudan URL ile gitmeye çalışırsa erişim reddedilir (403). |
| Son koşul | Danışman bilgileri görmüştür. MVP'de danışman öğrenci verisini değiştirmez [V-04]. |
| İlgili FR | FR-10, FR-11 |

### KS-04 — AI servisi kullanılamazken planlama (hata senaryosu)
| Alan | Açıklama |
|------|----------|
| Aktör | Öğrenci, sistem |
| Tetikleyici | AI isteği zaman aşımına uğrar (>15 sn), kota hatası alır veya geçersiz çıktı döner |
| Ana akış | 1. Sistem kullanıcıya anlaşılır bir mesaj gösterir: "Şu anda AI önerisi üretilemiyor. Planınızı manuel olarak oluşturmaya devam edebilirsiniz." 2. Manuel planlama ve kural kontrolü çalışmaya devam eder. 3. Hata, kişisel veri içermeden kaydedilir. |
| Son koşul | Sistem çökmez; plan kaydedilebilir (AC-06). |
| İlgili FR | FR-09, NFR-05 |

## 5. Kullanıcı hikâyeleri

Format: *"Bir <rol> olarak, <amaç> istiyorum, böylece <fayda>."* Her hikâyenin kabul kriterleri Given/When/Then (Verilen/Olduğunda/O zaman) biçimindedir. Öncelikler MoSCoW yöntemiyle verilmiştir: M = Must (olmalı), S = Should (olmalı ama ertelenebilir), C = Could (olabilir).

| ID | Hikâye | Öncelik | İlgili FR |
|----|--------|---------|-----------|
| US-01 | Bir **öğrenci** olarak, takma adımı, sınıfımı ve akademik hedefimi girip düzenlemek istiyorum, böylece öneriler bana göre şekillenir. | M | FR-01 |
| US-02 | Bir **öğrenci** olarak, tamamladığım, kaldığım ve planladığım dersleri notlarıyla görmek istiyorum, böylece akademik durumumu anlarım. | M | FR-03 |
| US-03 | Bir **öğrenci** olarak, gelecek dönem için ders planı oluşturup kaydetmek istiyorum, böylece sonra geri dönüp düzenleyebilirim. | M | FR-04 |
| US-04 | Bir **öğrenci** olarak, plana ders eklediğimde ön koşul, AKTS ve çakışma sorunlarını anında görmek istiyorum, böylece geçersiz bir plan kesinleştirmem. | M | FR-05 |
| US-05 | Bir **öğrenci** olarak, hedefime uygun ders önerilerini gerekçeleriyle almak istiyorum, böylece neden o dersleri almam gerektiğini anlarım. | M | FR-06 |
| US-06 | Bir **öğrenci** olarak, AI önerisini kabul etmek, reddetmek veya düzenlemek istiyorum, böylece son kararı ben veririm. | M | FR-07 |
| US-07 | Bir **öğrenci** olarak, geçmiş AI önerilerimi ve verdiğim kararları görmek istiyorum, böylece fikrimi nasıl değiştirdiğimi izleyebilirim. | S | FR-08 |
| US-08 | Bir **öğrenci** olarak, AI çalışmadığında bunu açıkça görmek ve manuel planlamaya devam etmek istiyorum, böylece işim yarım kalmaz. | M | FR-09 |
| US-09 | Bir **danışman** olarak, bana atanmış öğrencilerin planlarını ve kural ihlallerini görmek istiyorum, böylece riskli öğrencilere öncelik veririm. | M | FR-10 |
| US-10 | Bir **danışman** olarak, öğrencilerimin AI öneri geçmişini ve kararlarını görmek istiyorum, böylece görüşmeye hazırlıklı gelirim. | S | FR-10 |
| US-11 | Bir **danışman/yönetici** olarak, ders, AKTS, ön koşul ve ders saati bilgilerini yönetmek istiyorum, böylece katalog güncel kalır. | S | FR-02 |
| US-12 | Bir **kullanıcı** olarak, yalnızca yetkili olduğum verileri görmek istiyorum, böylece kişisel akademik bilgilerim korunur. | M | FR-11 |
| US-13 | Bir **öğrenci** olarak, AI önerisine puan ve yorumla geri bildirim vermek istiyorum, böylece öneri kalitesi ölçülebilir. | C | FR-07 |

### Seçilmiş hikâyelerin kabul kriterleri (örnek)

**US-04 — Anında kural kontrolü**
- **Verilen:** Bora (OGR-002, AKTS sınırı 24) 2027-Bahar planında MAT102, MAT104, FIZ102, BIL204 dersleri (22 AKTS) varken
- **Olduğunda:** ING102 (3 AKTS) dersini eklediğinde
- **O zaman:** Toplam 25/24 AKTS gösterilir, KR-02 "Üst AKTS sınırı aşıldı" ENGEL olarak listelenir ve "Kesinleştir" düğmesi pasif olur (RT-05).

**US-05 — Gerekçeli AI önerisi**
- **Verilen:** Ada'nın (OGR-001) hedefi "Yapay zekâ ve makine öğrenmesi" iken
- **Olduğunda:** 2027-Bahar için "AI önerisi al" dediğinde
- **O zaman:** En az bir ders önerilir. Her önerinin boş olmayan bir gerekçesi ve hedefle ilişkisini gösteren "kullanılan girdiler" alanı vardır. Önerilen tüm dersler kural kontrolünden geçmiştir (AC-04).

**US-08 — AI kesintisi**
- **Verilen:** AI servisi erişilemez durumdayken (ör. geçersiz anahtar veya ağ hatası)
- **Olduğunda:** Öğrenci "AI önerisi al" dediğinde
- **O zaman:** En geç 15 sn içinde kullanıcı dostu bir hata mesajı gösterilir. Sayfa çökmez. Öğrenci ders ekleyip planı kaydedebilir (AC-06).

**US-12 — Erişim kontrolü**
- **Verilen:** Öğrenci Cem (OGR-003) giriş yapmışken
- **Olduğunda:** Ada'nın (OGR-001) planına ait API ucunu doğrudan çağırdığında
- **O zaman:** Sunucu 403 döner ve veri sızmaz.

## 6. Kapsam önerisi (MVP)

Teknik şartname, MVP'nin kapsam analizine göre seçilmesini istiyor. Analist önerisi aşağıda. Nihai kararı Lider P3-05'te (#6) verir.

| Kapsamda (MVP) | Kapsam dışı / bonus |
|----------------|---------------------|
| Öğrenci: profil, geçmiş, plan, kural kontrolü, AI önerisi, karar, geçmiş | Danışmanın plana yorum yazması veya planı onaylaması (C) |
| Danışman: atanmış öğrencileri salt-okunur görüntüleme | Gerçek öğrenci bilgi sistemiyle entegrasyon |
| Seed veriyle gelen katalog + basit katalog yönetimi (S) | Haftalık ders programı görsel takvimi (C) |
| Basit giriş ve rol tabanlı erişim (seed kullanıcılar) | E-posta/bildirim, PWA (bonus) |
| Tek fakülte/bölüm, kurgusal katalog | Çok bölüm, çift anadal, yan dal kuralları |

## 7. Varsayımlar

Bu dokümandaki senaryo ve hikâyeler aşağıdaki varsayımlara dayanır. Varsayımların kaynağı ve durumu [sozluk-varsayimlar-acik-sorular.md](sozluk-varsayimlar-acik-sorular.md) §2'dir.

| ID | Varsayım | Bu dokümanda etkilediği yer |
|----|----------|-----------------------------|
| V-01 | Tek bir kurgusal bölüm (Bilgisayar Mühendisliği) ve tek bir müfredat kapsamdadır. | §6 MVP kapsamı |
| V-03 | Ders kataloğu seed ile gelir. Katalog yönetimi danışman veya yönetici rolüne açıktır. | PD-02, US-11 |
| V-04 | MVP'de danışman öğrenci verisini değiştirmez (salt-okunur). | KS-03 son koşulu, §6 |
| V-05 | Giriş, seed kullanıcılarla çalışan basit kullanıcı adı + parola girişidir. | KS-01..KS-03 ön koşulları, US-12 |
| V-08 | Bir dersin ön koşulu ile aynı dönemde alınması yasaktır. | KS-01 kural kontrolü |
| V-09 | AI servisi sunucu tarafından çağrılır; istemci AI sağlayıcısıyla doğrudan konuşmaz. | KS-02, KS-04 |
| V-10 | Demo ve testlerde yalnızca `veri/` içindeki sentetik veriler kullanılır. | §3 personalar, §5 kabul kriterleri |
