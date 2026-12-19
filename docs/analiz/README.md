# Analiz Paketi — AI Destekli Akademik Danışmanlık ve Ders Planlama Sistemi

> **Rol:** Analist (Tarık Kılıç) · **Sürüm:** 0.2 · 2026-12-19
> Bu klasör, Hafta 1–2 analiz çıktılarını içerir. Her doküman ilgili GitHub issue'sunun "Beklenen çıktı" yoluna yerleştirilmiştir.

## İçindekiler

| Doküman | Görev | Issue | İçerik |
|---------|-------|-------|--------|
| [paydaslar-ve-senaryolar.md](paydaslar-ve-senaryolar.md) | P3-01 | #2 | Paydaşlar, personalar, 4 kullanım senaryosu (KS-01..KS-04), 13 kullanıcı hikâyesi, varsayımlar |
| [gereksinimler.md](gereksinimler.md) | P3-02 | #3 | FR-01..FR-11, NFR-01..NFR-15, AC-01..AC-18, FR ↔ AC eşleşmesi ve MVP kapsamı |
| [akademik-kurallar.md](akademik-kurallar.md) + [`veri/`](veri/) | P3-03 | #4 | H-01..H-07 hesaplamalar, KR-01..KR-11 kurallar, kural başına geçerli/geçersiz örnek, sentetik test veri seti |
| [ai-tasarimi.md](ai-tasarimi.md) + [`sema/`](sema/) | P3-11 | #17 | AI kullanım senaryosu, girdi/çıktı JSON şeması, hata akışı, mahremiyet önlemleri |
| [veri-gereksinimleri.md](veri-gereksinimleri.md) | P3-04 girdisi | #5 | Kavramsal veri gereksinimleri; nihai hâli [`../tasarim/er-diyagrami.md`](../tasarim/er-diyagrami.md) |
| [sozluk-varsayimlar-acik-sorular.md](sozluk-varsayimlar-acik-sorular.md) | Ortak referans | — | Sözlük, varsayımlar (V-xx), açık sorular, risk girdileri |

**Veri ve şemalar** (hepsi sentetik/kurgusal, kişisel veri içermez — NFR-03)
- `veri/ders_katalogu.json`: 31 dersten oluşan kurgusal katalog
- `veri/donemler.json`: 9 dönem (2023-GÜZ … 2027-GÜZ)
- `veri/ogrenciler.json`: 6 sentetik öğrenci ve 2 danışman (beklenen GNO/AKTS değerleriyle)
- `veri/kural_test_vakalari.json`: RT-01..RT-18 (beklenen kural sonuçlarıyla)
- `sema/ai_girdi.schema.json`, `sema/ai_cikti.schema.json` ve örnek girdi/çıktı

Seed betiği (`server/prisma/seed.ts`) ve kural motoru testleri bu dosyaları doğrudan okur; veri tek bir yerde tutulur.

## Tek bakışta temel kararlar
1. **Katmanlar ayrı:** Plan geçerliliğine yalnızca deterministik **kural motoru** (KR-01..KR-11) karar verir. AI yalnızca **tavsiye** üretir ve her çıktısı kural motorundan geçer.
2. **Asgari veri:** AI'a kimlik, takma ad, not veya GNO gitmez. Yalnızca hedef, ders kodları, aday dersler ve AKTS sınırları gider.
3. **AI kesintisinde** manuel planlama eksiksiz çalışır (`AI_PROVIDER` boş bırakılarak test edilir).
4. **Tüm veriler sentetik**, kurallar **kurgusal**.
5. MVP önerisi: öğrenci akışının tamamı + danışmanın salt-okunur görünümü + basit rol tabanlı giriş (nihai karar P3-05, #6).
