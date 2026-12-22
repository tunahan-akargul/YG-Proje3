# AI Sağlayıcı Seçimi ve Maliyet/Risk Planı

> **Görev:** P3-05 (#7) · **Rol:** Lider (Tunahan Akargül)
> **Girdi:** [ai-tasarimi.md](../analiz/ai-tasarimi.md) §8 (seçenekler), NFR-05, NFR-07, NFR-08, NFR-09, NFR-10
> **Durum:** **Karar verildi** (22.12.2026): Gemini API ücretsiz katmanı. Bkz. §6.
> **Sürüm:** 1.0 · 22.12.2026

## 1. İhtiyaç

Şartname §5'e göre AI gereksinimi salt if–else ile karşılanamaz. Sistemin AI'dan beklentisi:

- Serbest metin hedefi ("oyun geliştirme", "veri bilimi") ders içerikleriyle **anlamsal** olarak eşleştirmek,
- Türkçe, kısa ve gerekçeli öneri üretmek,
- Sabit bir **JSON şemasına** uyan çıktı vermek ([ai_cikti.schema.json](../analiz/sema/ai_cikti.schema.json)),
- Düşük maliyetli, hızlı (zaman aşımı 15 sn) ve sunucu tarafından çağrılabilir olmak.

Kural kontrolü AI'ın görevi **değildir**. Her çıktı kural motorundan geçer (NFR-04).

## 2. Değerlendirme ölçütleri

| Ölçüt | Ağırlık | Neden |
|-------|---------|-------|
| Çıktı kalitesi (Türkçe gerekçe, JSON şemaya uyum) | Yüksek | Puanlamada "AI'ın probleme katkısı" 12 puan |
| Maliyet ve öngörülebilirlik | Yüksek | Öğrenci projesi; bütçe sınırlı (NFR-08) |
| Veri işleme / gizlilik | Orta | Veri sentetik ve asgari olsa da gönderilen veri eğitimde kullanılmamalı |
| Kurulum ve demo güvenilirliği | Yüksek | Demo makinesinde sorunsuz çalışmalı |
| Takımın erişimi | Orta | Hesap açma, ödeme yöntemi |

## 3. Seçenekler

> Fiyatlar 1M token başınadır (girdi / çıktı). **Yalnızca "doğrulandı" işaretli fiyatlar sağlayıcının resmi sayfasından teyit edilmiştir.** Diğerleri teslimden önce resmi sayfadan kontrol edilmelidir.

| Seçenek | Model (örnek) | Fiyat | Artı | Eksi |
|---------|---------------|-------|------|------|
| **A1. Anthropic Claude API** | Claude Haiku 5.5 (`claude-haiku-5-5`) | **$0,10 / $0,50** (≤100K token istem) · doğrulandı, 22.12.2026 [1] | Çok ucuz ve hızlı; yapılandırılmış çıktı (JSON şema) desteği; API verisi varsayılan olarak model eğitiminde kullanılmaz | Ön ödemeli kredi ve ödeme yöntemi gerekir; internet bağımlı |
| **A2. Google Gemini API** | Flash sınıfı model | Ücretsiz katman var; ücretli fiyatlar **doğrulanmadı** (bazı modellerde 01.01.2027'de fiyat artışı duyurusu görülüyor) [2] | Ücretsiz katmanla sıfır maliyet; JSON çıktı desteği | Ücretsiz katmanda gönderilen veri ürün geliştirmede kullanılabilir; ücretsiz katmanın hız limitleri düşük; fiyatlar değişken |
| **A3. OpenAI API** | "mini" sınıfı model | **Doğrulanmadı** (üçüncü taraf kaynaklarda çelişkili) [3] | Yaygın, yapılandırılmış çıktı desteği | Ödeme yöntemi gerekir; güncel fiyat teyit edilemedi |
| **B. Yerel açık kaynak LLM** | Ollama + küçük model | $0 | Veri dışarı çıkmaz; internet gerekmez | Demo makinesinde GPU/RAM gereksinimi; Türkçe kalitesi ve JSON uyumu değişken; her üyenin kurulumu farklı |
| **C. Embedding benzerliği + şablon gerekçe** | – | Çok düşük | Deterministik, ucuz | Gerekçeler mekanik; "anlamlı AI" algısı zayıf |

## 4. Maliyet tahmini

[ai-tasarimi.md](../analiz/ai-tasarimi.md) §8 ve NFR-08 varsayımları: istek başına ~1.500 girdi, ~800 çıktı token'ı. Modelin düşünme (thinking) token'ları da çıktı olarak faturalandığı için çıktı **~1.000 token** alınmıştır.

| Senaryo | İstek sayısı | Girdi | Çıktı | Claude Haiku 5.5 ile maliyet |
|---------|-------------|-------|-------|------------------------------|
| İstek başına | 1 | 1.500 | 1.000 | ≈ $0,00065 |
| Geliştirme + test + vaka seti + demo | 1.000 | 1,5M | 1,0M | ≈ **$0,65** |
| Güvenlik payıyla (×5) | 5.000 | 7,5M | 5,0M | ≈ $3,25 |

Not: Haiku 5.5'in yeni tokenizer'ı aynı metni eski modellere göre ~%30 daha fazla token olarak sayar [1]. Bu durum tablodaki güvenlik payının içindedir.

## 5. Önerilen mimari: sağlayıcı soyutlaması + kademeli yedek

```
Öneri isteği ──▶ AiSaglayici (arayüz)
                   ├─ ClaudeSaglayici   (birincil)
                   ├─ OllamaSaglayici   (opsiyonel, zaman kalırsa)
                   └─ KapaliSaglayici   (AI_PROVIDER boşsa: "AI şu an kullanılamıyor")
                         │
                         ▼
               zod şema doğrulaması ──▶ kural motoru ──▶ kullanıcıya TAVSİYE
```

- Sağlayıcı `server/.env` içindeki `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` ile seçilir. Sağlayıcı değiştirmek **kod değişikliği gerektirmez** (yalnızca yeni bir arayüz uygulaması).
- AI yoksa veya hata verirse uygulama çökmez; kullanıcı manuel planlamaya devam eder (NFR-05, AC-06).
- Otomatik testler gerçek API'yi çağırmaz; taklit (mock) sağlayıcı kullanılır. Böylece CI ücretsizdir ve anahtar gerektirmez.

## 6. Karar

**Karar: A2, Google Gemini API ücretsiz katmanı, Flash sınıfı bir model.** Kesin model ID'si P3-13'te (AI servisi) seçilir ve `server/.env` içindeki `AI_MODEL` ile belirtilir.

| Karar | Tarih | Karar veren |
|-------|-------|-------------|
| Gemini API ücretsiz katmanı (Flash sınıfı model) | 22.12.2026 | Tunahan Akargül (Lider) |

**Gerekçe:**

1. **Maliyet $0** ve ödeme yöntemi gerekmez. Bütçe riski (R-04) ortadan kalkar.
2. JSON çıktı desteği var; çıktı yine de zod şemasıyla ve kural motoruyla doğrulanır.
3. Sağlayıcı soyutlaması (§5) sayesinde gerekirse başka bir sağlayıcıya geçiş tek dosyalık iştir.

**Kabul edilen sınırlamalar ve önlemleri:**

| Sınırlama | Önlem |
|-----------|-------|
| Ücretsiz katmanda gönderilen veri Google tarafından ürün geliştirmede kullanılabilir | AI'a **yalnızca sentetik ve asgari** veri gider: kimlik, takma ad, not ve GNO gönderilmez (NFR-09). Bu durum kullanıcı belgesinde ve raporda açıkça belirtilir. |
| Hız/kota limitleri düşüktür (dakikalık ve günlük istek sınırı) | Öğrenci başına günlük 20 istek sınırı (NFR-08). 429 yanıtında kullanıcıya "AI kullanım sınırına ulaşıldı" mesajı ve manuel planlama (ai-tasarimi.md §6, `KOTA`). Otomatik testler gerçek API'yi çağırmaz. |
| Ücretsiz katman koşulları ve model listesi değişebilir | Teslimden 1 hafta önce sağlayıcı sayfası yeniden kontrol edilir. Kesinti durumunda R-01 önlemleri geçerlidir. |
| Demo sırasında kota dolabilir | Demo günü geliştirme amaçlı istek yapılmaz; demo için ayrı bir anahtar kullanılır. AI kapalı senaryosu da demoda gösterilir (AC-06). |

**Değerlendirilen alternatif:** A1, Claude Haiku 5.5 (doğrulanmış fiyat, tahmini toplam < $1, verisi varsayılan olarak eğitimde kullanılmaz). Ödeme yöntemi ve ön ödemeli kredi gerektirdiği için tercih edilmedi. Ücretsiz katman yetersiz kalırsa ilk geçiş seçeneğidir.

## 7. Raporlanacak bilgiler (şartname §5)

Teslim raporunda yer alacak (P3-18, P3-22):

- Kullanılan sağlayıcı, model ID ve prompt sürümü (öneri kaydında `model_adi`, `model_surumu`, `prompt_surumu` tutulur, NFR-10)
- Maliyet sınırı ($0, ücretsiz katman) ve kullanılan istek sayısı / kota durumu
- AI değerlendirme vaka seti sonuçları (P3-17)
- Başarısızlık durumları ve sistemin yanıtı ([ai-tasarimi.md](../analiz/ai-tasarimi.md) §6)

## 8. Anahtar yönetimi

- Anahtar Google AI Studio'dan alınır. Anahtar **yalnızca** Lider'de ve demo makinesinin `server/.env` dosyasında bulunur. Repoya, issue'ya, sohbet gruplarına yazılmaz.
- Diğer üyeler geliştirmede `AI_PROVIDER` boş (AI kapalı) veya taklit sağlayıcıyla çalışır. Gerekirse her üyeye ayrı ve düşük limitli anahtar verilir.
- Sızıntı şüphesinde anahtar sağlayıcı panelinden hemen iptal edilir ve yenisi üretilir (R-03).

## Kaynaklar

1. Anthropic, *Claude Haiku 5.5* model sayfası: https://platform.claude.com/docs/en/models/haiku-5-5/overview (erişim 22.12.2026)
2. Google, *Gemini API pricing*: https://ai.google.dev/gemini-api/docs/pricing (teyit edilmeli)
3. OpenAI, *API pricing*: https://developers.openai.com/api/docs/pricing (teyit edilmeli)
