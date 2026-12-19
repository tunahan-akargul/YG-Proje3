# Katkı Kuralları

GitHub issue, commit ve PR'lar **bireysel katkının zorunlu kanıtıdır** (bireysel puanın 15/40'ı).
Bu yüzden her iş bir issue ile başlar ve bir PR ile biter.

## İş akışı

1. **Issue seç** — Proje panosundan sana atanmış bir issue al (yoksa önce issue aç).
2. **Dal aç** — `main`'den, issue numarasıyla:
   ```bash
   git checkout main && git pull
   git checkout -b feat/12-ders-crud
   ```
   Önekler: `feat/` (özellik), `fix/` (hata), `docs/` (belge), `test/` (test), `chore/` (ayar/altyapı)
3. **Küçük ve anlamlı commit'ler at** — kendi bilgisayarından, kendi GitHub hesabınla.
4. **PR aç** — Açıklamaya `Closes #12` yaz, şablonu doldur, ekran görüntüsü/test çıktısı ekle.
5. **İnceleme** — En az **1 ekip arkadaşı** onaylamadan `main`'e birleştirilmez.
6. **Birleştir** — "Squash and merge" yerine normal merge tercih edin (commit geçmişi katkı kanıtıdır).

`main` dalına doğrudan push yapılmaz.

## Commit mesajları

```
<tür>: <kısa açıklama> (#issue)

feat: ders CRUD uç noktaları eklendi (#12)
fix: AKTS toplamı yanlış hesaplanıyordu (#27)
docs: ER diyagramı güncellendi (#4)
test: ön koşul kural testleri (#16)
```

## Kod kuralları

- TypeScript kullanılır; `npm run type-check` ve `npm test` PR öncesi geçmelidir.
- Dışarıdan gelen veri (istek gövdesi, **AI çıktısı**) `zod` ile doğrulanır.
- Veri tabanı değişikliği yalnızca `server/prisma/schema.prisma` + `npm run db:migrate` ile yapılır;
  oluşan migration dosyası PR'a eklenir.

## Yasaklar

- ❌ `.env`, API anahtarı, şifre veya token commit etmek
- ❌ Gerçek öğrenci adı, numarası, notu veya kişisel bilgisi kullanmak
- ❌ Başkasının yerine commit atmak (katkı kanıtını bozar)

Yanlışlıkla bir anahtar commit edildiyse: **hemen lidere haber ver ve anahtarı iptal et**;
dosyayı silmek yeterli değildir, anahtar Git geçmişinde kalır.
