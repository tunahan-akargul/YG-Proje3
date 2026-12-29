# Güvenlik ve Gizlilik Kontrol Listesi (P3-20, #41)

**Tarih:** 29.12.2026 · **Hazırlayan:** Tunahan Akargül (issue ilk olarak Ayşe Yurtseven'e atanmıştı)
**Otomatik testler:** [`guvenlik.test.ts`](../../server/src/__tests__/guvenlik.test.ts), [`yetki.test.ts`](../../server/src/__tests__/yetki.test.ts), [`ai-celiski.test.ts`](../../server/src/__tests__/ai-celiski.test.ts)

## 1. Kontrol listesi

| Kontrol | Gereksinim | Kanıt | Sonuç |
|---|---|---|---|
| Git geçmişinde anahtar yok | NFR-02, AC-08 | §2 taraması: 59 commit, 7 kalıp, 0 bulgu | Geçti |
| İzlenen dosyalarda anahtar yok | NFR-02 | `guvenlik.test.ts`, her PR'da | Geçti |
| `.env` hiç commit edilmemiş, `.gitignore` içinde | NFR-02 | `git log --all --diff-filter=A` yalnızca `.env.example` gösteriyor | Geçti |
| `.env.example` gizli değer içermiyor | NFR-02 | `guvenlik.test.ts` | Geçti |
| İstemci kodunda ve derlenmiş çıktıda anahtar veya AI adresi yok | NFR-02 | `guvenlik.test.ts` + `client/dist` taraması: 0 dosya | Geçti |
| Şemada ad, TC no, e-posta, telefon kolonu yok | NFR-03, FR-01.3 | `guvenlik.test.ts` | Geçti |
| Örnek veri sentetik ve takma adlı | NFR-03 | `guvenlik.test.ts` | Geçti |
| AI'a kimlik, takma ad ve not gitmiyor | NFR-09, AC-15 | `oneriler.test.ts` | Geçti |
| Hedefteki e-posta, telefon ve TC no maskeleniyor | NFR-09 | `oneriler.test.ts` | Geçti |
| Ham prompt ve ham yanıt saklanmıyor | FR-08.2 | `oneriler.test.ts` | Geçti |
| Oturumsuz istek 401 | FR-11.3, AC-12 | `yetki.test.ts` | Geçti |
| Başka öğrencinin verisi 403 | FR-11.2, AC-12 | `yetki.test.ts` | Geçti |
| Danışman yalnızca atanmış öğrenciyi okur, değiştiremez | FR-10, AC-11 | `yetki.test.ts`, `danismanlar.test.ts` | Geçti |
| Kural dışı AI önerisi kabul edilemiyor | NFR-04, AC-05 | [ai-celiski-testleri.md](ai-celiski-testleri.md) | Geçti |
| Parolalar bcrypt ile saklanıyor, yanıtlarda yok | NFR-11 | `ogrenciler.test.ts`, `yetki.test.ts` | Geçti |
| Oturum çerezi HttpOnly ve SameSite=Strict | NFR-11 | `yetki.test.ts` | Geçti |
| Hata yanıtlarında yığın izi yok | NFR-11 | `planlar.test.ts`, `danismanlar.test.ts` | Geçti |
| Kullanıcı girdisi ham SQL'e girmiyor | NFR-11 | Kod taraması: tek ham sorgu sabit `SELECT 1` | Geçti |
| Arayüzde ham HTML basılmıyor | NFR-11 | `v-html` / `innerHTML`: 0 kullanım | Geçti |

## 2. Git geçmişi taraması

```bash
git log --all -p --no-color | grep -cE 'AIza[0-9A-Za-z_-]{30,}|AQ\.[A-Za-z0-9_-]{30,}|sk-(ant-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}'
```

Sonuç: **0**. Geçmişte görülen tek parola, yerel geliştirme ve CI veri tabanının herkese açık `proje3` parolasıdır; gerçek bir sır değildir.

Gereksinimde örnek verilen `gitleaks` kurulu olmadığı için **çalıştırılmadı**. Tarama yukarıdaki kalıplarla sınırlıdır.

## 3. Bilinen eksikler

| Eksik | Risk | Öneri |
|---|---|---|
| Art arda yanlış parola denemesine sınır yok | Orta: internete açılırsa parola denenebilir | Yayına alınmadan önce giriş ucuna istek sınırı |
| `npm audit --omit=dev`: 4 yüksek uyarı (`prisma` → `mysql2`, `effect`) | Düşük: paketler Prisma komut satırı aracıyla geliyor, MySQL kullanılmıyor | 7.x serisinde düzeltilmiş kararlı sürüm henüz yok; çıkınca güncellenmeli |
| Canlı ortamda HTTPS denenmedi | Düşük: demo yerel makinede | Yayında `NODE_ENV=production` ve HTTPS zorunlu; çerez yalnızca o zaman `Secure` olur |
| Erişim testleri taklit veri tabanıyla | Düşük | Gerçek veri tabanıyla uçtan uca deneme P3-19'da (#40) |
