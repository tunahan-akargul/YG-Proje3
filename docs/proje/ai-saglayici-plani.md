# AI Sağlayıcı Seçimi ve Maliyet/Risk Planı

> **Görev:** P3-05 (#7) · **Rol:** Lider (Tunahan Akargül)
> **Girdi:** [ai-tasarimi.md](../analiz/ai-tasarimi.md) §8 (seçenekler), NFR-05, NFR-07, NFR-08, NFR-09, NFR-10
> **Durum:** **Öneri, ekip onayı bekliyor.** Onaylanınca §6'daki karar satırı doldurulur.
> **Sürüm:** 0.9 · 22.12.2026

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

## 6. Öneri ve karar

**Öneri: A1, Claude Haiku 5.5, birincil sağlayıcı.** Gerekçe:

1. Doğrulanmış ve çok düşük fiyat: tüm proje için beklenen maliyet $1'ın altında.
2. Yapılandırılmış çıktı desteği, AI çıktısının şemaya uymaması riskini (R-11) azaltır.
3. API verisi varsayılan olarak eğitimde kullanılmaz. Ücretsiz katmanlardaki veri kullanımı belirsizliği yok.
4. Soyutlama sayesinde ekip isterse A2'ye (Gemini ücretsiz katman) geçiş tek dosyalık iştir.

**Bütçe sınırı:** Proje toplamı **$5**. Sağlayıcı panelinde $5 aylık harcama limiti tanımlanır. Uygulama içinde öğrenci başına günlük 20 istek sınırı (NFR-08).

**Alternatif (bütçe hiç yoksa):** A2, Gemini ücretsiz katmanı. Bu durumda yalnızca sentetik veri gönderildiği raporda belirtilir ve hız limitleri nedeniyle demo öncesi istekler sınırlanır.

| Karar | Tarih | Onaylayanlar |
|-------|-------|--------------|
| _(doldurulacak)_ | | |

## 7. Raporlanacak bilgiler (şartname §5)

Teslim raporunda yer alacak (P3-18, P3-22):

- Kullanılan sağlayıcı, model ID ve prompt sürümü (öneri kaydında `model_adi`, `model_surumu`, `prompt_surumu` tutulur, NFR-10)
- Maliyet sınırı ve gerçekleşen toplam harcama (sağlayıcı panelinden)
- AI değerlendirme vaka seti sonuçları (P3-17)
- Başarısızlık durumları ve sistemin yanıtı ([ai-tasarimi.md](../analiz/ai-tasarimi.md) §6)

## 8. Anahtar yönetimi

- Anahtar **yalnızca** Lider'de ve demo makinesinin `server/.env` dosyasında bulunur. Repoya, issue'ya, sohbet gruplarına yazılmaz.
- Diğer üyeler geliştirmede `AI_PROVIDER` boş (AI kapalı) veya taklit sağlayıcıyla çalışır. Gerekirse her üyeye ayrı ve düşük limitli anahtar verilir.
- Sızıntı şüphesinde anahtar sağlayıcı panelinden hemen iptal edilir ve yenisi üretilir (R-03).

## Kaynaklar

1. Anthropic, *Claude Haiku 5.5* model sayfası: https://platform.claude.com/docs/en/models/haiku-5-5/overview (erişim 22.12.2026)
2. Google, *Gemini API pricing*: https://ai.google.dev/gemini-api/docs/pricing (teyit edilmeli)
3. OpenAI, *API pricing*: https://developers.openai.com/api/docs/pricing (teyit edilmeli)
