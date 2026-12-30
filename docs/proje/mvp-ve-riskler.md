# MVP Kapsamı, Rol/Görev Dağılımı ve Risk Kaydı

> **Görev:** P3-05 (#6) · **SDLC:** Proje planlama · **Rol:** Lider (Tunahan Akargül)
> **Doğrulama ölçütü:** Her üyeye geliştirme görevi atanmış; her riskin önlemi ve sorumlusu var.
> **Girdi:** [gereksinimler.md](../analiz/gereksinimler.md) §4 (FR ↔ AC ve MVP önerisi), [paydaslar-ve-senaryolar.md](../analiz/paydaslar-ve-senaryolar.md) §6
> **Sürüm:** 1.1 · 30.12.2026 (§3.2 risk durumu eklendi)

## 1. MVP kararı

Analistin MoSCoW önerisi **olduğu gibi kabul edilmiştir**. Kapsam kararının ölçütü: teslimde web + veri tabanı + AI zincirinin uçtan uca çalışması ve AI kapalıyken manuel planlamanın bozulmaması.

### 1.1 MVP'de (teslim için zorunlu)

| FR | Özellik | Not |
|----|---------|-----|
| FR-01 | Öğrenci profili (takma ad, sınıf, hedef, ilgi alanları) | Kişisel veri alanı yok |
| FR-02 | Ders kataloğu, dönemler, ön koşullar | **Seed ile gelir.** Arayüzden katalog yönetimi MVP dışı (S) |
| FR-03 | Akademik geçmiş ve özet kart (GNO, AKTS) | |
| FR-04 | Dönem planı oluşturma, kaydetme, kesinleştirme | AC-01 |
| FR-05 | Deterministik kural motoru (KR-01..KR-11) | AI'dan bağımsız; son söz burada |
| FR-06 | AI ders/öğrenme önerisi (gerekçeli) | Öğrenme önerileri de MVP'de (analist önerisi kabul) |
| FR-07 | Öneriyi kabul / ret / düzenleme | Puan/yorum geri bildirimi (FR-07.4) MVP dışı |
| FR-08 | Öneri geçmişi ve kullanıcı kararı | AC-07 |
| FR-09 | Güvenli hata akışı (AI yoksa manuel plan) | AC-06 |
| FR-10 | Danışman: atanmış öğrencileri **salt-okunur** görme | Riskli öğrenci rozeti (FR-10.3) MVP dışı |
| FR-11 | Seed kullanıcılarla giriş ve rol tabanlı erişim | |

### 1.2 MVP dışı (zaman kalırsa, öncelik sırasıyla)

1. FR-02.2 arayüzden katalog yönetimi (S)
2. FR-10.3 riskli öğrenci rozeti (S)
3. FR-07.4 öneriye puan/yorum (C)
4. PWA bonusu (çevrimdışı plan görüntüleme, ana ekrana ekleme). Yalnızca MVP tamamen bittiyse başlanır.
5. Danışmanın planı onaylaması veya yorum yazması (C)

### 1.3 Bilinçli olarak kapsam dışı

Gerçek öğrenci bilgi sistemi entegrasyonu, resmi ders kaydı, kontenjan/şube, çift anadal/yan dal/muafiyet, e-posta bildirimleri. Ayrıntı: [gereksinimler.md](../analiz/gereksinimler.md) §5.

## 2. Ekip, roller ve görev dağılımı

| Üye | GitHub | Esas rol | Rol görevleri | Geliştirme görevleri |
|-----|--------|----------|---------------|----------------------|
| Tunahan Akargül | `tunahan-akargul` | Lider | P3-05, P3-23, P3-24, PR incelemeleri | CI (#10), öğrenci/dönem CRUD (#12), AI öneri servisi (P3-13), öneri ekranı (P3-14, ortak) |
| Tarık Kılıç | `TedT002` | Analist | P3-01, P3-02, P3-03, P3-11 | Şema + seed (#11), kural motoru (#16), AI çıktısının kural doğrulaması, danışman görünümü |
| Ayşe Yurtseven | `ayseyurtseven` | Test/Kalite | P3-12, P3-16, P3-17, P3-19, P3-20 | Ders/ön koşul/kayıt CRUD (#13), kural motoru testleri (#18), öneri geçmişi (P3-15) |
| Oğuzhan İnce | `7Oguzhan7` | Dokümantasyon/Sunum | P3-06, P3-18, P3-21, P3-22 | Ana düzen ve menü (#9), akademik geçmiş ekranı (#14), dönem planı ekranı (#15), öneri ekranı (P3-14, ortak) |

Her üyenin en az dört geliştirme issue'su vardır. Katkılar yalnızca kendi hesabından açılan PR'larla sayılır ([CONTRIBUTING.md](../../CONTRIBUTING.md)).

### 2.1 Çalışma düzeni

- **Takvim:** Hafta 1 → 25.12.2026 · Hafta 2 → 01.01.2027 · Hafta 3 → 08.01.2027 · Hafta 4 (teslim) → 15.01.2027
- **Haftalık kontrol** (her milestone sonunda): Verilen iş gerçekten çalışıyor mu? Katkılar izlenebilir mi? Riskler ve engeller kayıtlı mı? Bu tablo o gün güncellenir.
- **Kod akışı:** issue → dal → PR → CI → en az 1 onay → merge. `main` korumalıdır.

## 3. Risk kaydı

Olasılık (O) ve etki (E): 1 = düşük, 2 = orta, 3 = yüksek. **Skor = O × E.** Skoru 6 ve üzeri olan riskler haftalık kontrolde konuşulur.

| ID | Risk | O | E | Skor | Önlem | Belirti / tetikleyici | Sorumlu |
|----|------|---|---|------|-------|----------------------|---------|
| R-01 | **AI servisi kesintisi** (ağ, kota, sağlayıcı hatası) demo sırasında yaşanır | 2 | 3 | **6** | Kural motoru ve manuel planlama AI'dan bağımsız (NFR-05). 15 sn zaman aşımı, kullanıcıya güvenli mesaj (FR-09). Demo öncesi AI kapalı senaryo provası. | Zaman aşımı/429 logları | Tunahan |
| R-02 | **AI geçersiz veya uydurma ders önerir** (halüsinasyon) | 3 | 2 | **6** | AI'a yalnızca kurallara uyan aday dersler verilir (ön filtre). Çıktı zod şemasıyla ve kural motoruyla yeniden doğrulanır. Katalog dışı ders reddedilir (AC-05). | Vaka setinde (P3-17) red oranı | Tarık, Ayşe |
| R-03 | **API anahtarı sızıntısı** (repoya commit, istemci koduna gömme) | 2 | 3 | **6** | Anahtar yalnızca `server/.env` içinde, `.gitignore`'da. AI çağrısı yalnızca sunucudan. Sağlayıcı panelinde harcama limiti. GitHub secret scanning açık. Sızıntıda anahtar **hemen iptal** edilir. | Secret scanning uyarısı | Tunahan |
| R-04 | **Ücretsiz katman kotasının dolması** (döngüde tekrar eden istekler, test veya demo sırasında) | 2 | 2 | 4 | Gemini ücretsiz katmanı kullanılır, maliyet $0. Öğrenci başına günlük 20 istek (NFR-08). Otomatik testlerde gerçek API yerine taklit (mock) istemci. Demo için ayrı anahtar. 429 yanıtında manuel planlamaya düşülür. | 429 yanıtları, AI Studio kullanım sayfası | Tunahan |
| R-05 | **Prompt enjeksiyonu** (hedef metniyle AI'ı kural dışı öneriye yönlendirme) | 2 | 2 | 4 | Hedef metni yalnızca veri olarak gönderilir. Çıktı her durumda kural motorundan geçer. Vaka E-05 testi (NFR-12). | E-05 sonucu | Ayşe |
| R-06 | **Gerçek kişisel veri kullanılması** | 1 | 3 | 3 | Yalnızca `docs/analiz/veri/` içindeki sentetik veri. Şemada ad/TC/e-posta alanı yok. PR kontrol listesinde madde var. | PR incelemesi | Ayşe |
| R-07 | **Bir üyenin görevlerinin gecikmesi** veya katkının izlenememesi | 2 | 3 | **6** | Haftalık milestone kontrolü. 2 günden uzun ilerlemeyen issue'da eşli çalışma veya görev bölme. Lider P3-23'te üye bazlı katkı listesini izler. | Milestone'da açık issue sayısı | Tunahan |
| R-08 | **Entegrasyon çakışmaları** (aynı dosyada paralel değişiklik, şema değişikliğinin ekranları bozması) | 2 | 2 | 4 | Küçük PR'lar, CI'da tip denetimi + migration + testler. Şema değişiklikleri yalnızca migration ile. Uzun yaşayan dal yok. | CI kırmızı | Tunahan |
| R-09 | **Kapsam kayması** (bonus/PWA'ya erken başlamak) | 2 | 2 | 4 | MVP listesi (§1.1) bitmeden §1.2'ye geçilmez. | Hafta 3 sonunda açık MVP issue'su | Tunahan |
| R-10 | **Demo ortamı çalışmaz** (Docker, port, eksik `.env`) | 2 | 3 | **6** | Kurulum README'de ≤ 3 komut (NFR-13). Demo makinesinde 1 gün önce temiz kurulum provası. Yedek olarak ekran kaydı. | Prova sonucu | Oğuzhan |
| R-11 | **Seçilen AI modeli Türkçe/JSON çıktıda zayıf kalır** | 1 | 2 | 2 | Yapılandırılmış çıktı (JSON şema) kullanılır. Şema hatasında 1 yeniden deneme. Vaka setiyle ölçülür. Sağlayıcı soyutlaması sayesinde model değiştirilebilir. | Vaka seti puanı | Tunahan, Ayşe |
| R-12 | **Teslim belgelerinin son haftaya yığılması** | 2 | 2 | 4 | Belgeler issue olarak hafta hafta açılır. README ve AI belgesi kodla birlikte güncellenir. | Hafta 3 sonunda belge durumu | Oğuzhan |

### 3.1 Risk izleme

- Her milestone sonunda bu tablo güncellenir: gerçekleşen riskler "Durum" notuyla işaretlenir.
- Gerçekleşen bir risk için GitHub'da `hata` veya görev issue'su açılır ve buraya bağlantı eklenir.

### 3.2 Risk durumu (30.12.2026)

Canlı demo ve teslim henüz yapılmadığı için R-01, R-04, R-10 ve R-12 teslim gününe kadar izlenir.

| ID | Durum | Açıklama |
|----|-------|----------|
| R-01 | **Gerçekleşti, izleniyor** | Google yoğunluğu yüzünden isteklerin bir bölümü yanıtsız kaldı. Güvenli mesaj ve manuel plan çalıştı. PR #62 ile 15 sn içinde en fazla 4 kez denenir; demoda yedek akış hazır tutulur. |
| R-02 | Önlem çalışıyor | Gerçek modelin önerdiği 33 derste kural dışı veya katalog dışı ders yok (PR #57). Taklit çelişkilerin tümü engellendi (PR #54). |
| R-03 | Gerçekleşmedi | Anahtar Git geçmişinde yok; GitHub gizli anahtar taraması açık ve uyarı yok. |
| R-04 | **Gerçekleşti, izleniyor** | `gemini-helium` ücretsiz kotası denemelerde bir kez doldu. Otomatik testler gerçek API kullanmaz. |
| R-05 | Önlem çalışıyor | Enjeksiyon denemesi yanıt alınan üç denemede de sonuç vermedi. Tek metinle sınandı. |
| R-06 | Gerçekleşmedi | Yalnızca sentetik veri kullanılıyor; şemada ad, TC veya e-posta alanı yok. |
| R-07 | **Gerçekleşti, giderildi** | Bazı görevler yeniden dağıtıldı; ayrıntı [katki-raporu.md](katki-raporu.md) §2. |
| R-08 | **Gerçekleşti, giderildi** | #13 iki PR'da yazıldı. #28 birleşti; çakışan #30 birleştirilmeden kapatıldı (30.12.2026). |
| R-09 | Gerçekleşti, giderildi | PWA'ya MVP issue'ları kapandıktan sonra başlandı, ancak FR-01 profil ekranının eksik olduğu sonradan görüldü. Ekran PR #61'de eklendi. |
| R-10 | Açık | Temiz kurulum provası ve yedek ekran kaydı yapılmadı. |
| R-11 | **Kısmen gerçekleşti** | JSON çıktısı çoğunlukla geçerli. `gemini-3.5-flash-lite` bazen Türkçe karakter kullanmıyor. |
| R-12 | İzleniyor | README, kılavuz ve AI belgesi tamam. Rapor PDF'i, kişi puanları ve teslim kaldı. |

## 4. AI maliyeti ve sağlayıcı

Karar: **Gemini API ücretsiz katmanı** (maliyet $0). Gerekçe, sınırlamalar ve yedek planı ayrı belgededir: [ai-saglayici-plani.md](ai-saglayici-plani.md) (#7).
