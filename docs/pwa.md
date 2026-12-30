# Kurulabilir Uygulama ve Çevrim Dışı Plan (#46)

## Nasıl denenir?

Service worker yalnızca derlenmiş sürümde çalışır; `npm run dev` ile çalışmaz. API açıkken:

```bash
npm run build -w client
```

```bash
npm run preview -w client
```

1. `http://localhost:4173` adresinde öğrenci olarak giriş yapın ve **Dönem Planı** ekranını açın.
2. Adres çubuğundaki yükleme simgesiyle uygulamayı kurun.
3. Preview sunucusunu durdurup sayfayı yenileyin. Son plan salt-okunur açılır.

## Nasıl çalışır?

| Konu | Karar |
|---|---|
| Önbellek | Yalnızca uygulama dosyaları. API yanıtları önbelleğe **alınmaz**. |
| Son plan | Dönem Planı ekranı açılınca veya plan kaydedilince tarayıcıda (`localStorage`) saklanır. |
| Saklananlar | Takma ad, dönem, dersler, saatler, AKTS toplamı ve kural sonuçları. Not, GNO ve hedef saklanmaz. |
| Silinme | Çıkışta ve yeni girişte silinir. |
| Çevrim dışı | AI önerisi, öneri kararı ve plan kaydetme düğmeleri kapanır; kullanıcı uyarılır. |

Oturum süresi dolarsa kopya silinmez. Ortak bilgisayarda **Çıkış yap** kullanılmalıdır.
Kural sonuçları kopyanın alındığı andaki hâlidir; planı kesinleştirme kararı yine sunucudadır.

## Doğrulama (30.12.2026, Chrome for Testing)

| Kontrol | Sonuç |
|---|---|
| Chrome'un kurulabilirlik denetimi (`Page.getInstallabilityErrors`) | Engel yok |
| Önbellekteki API yanıtı | 0 |
| Sunucu kapalıyken yeniden açılış | Uygulama ve son plan açıldı |
| Sayfa açıkken bağlantı kesilmesi | Uyarı çıktı, kaydetme kapandı |
| Bağlantı geri gelince | Açılmak istenen sayfaya dönüldü |

![Çevrim dışı plan görünümü](gorseller/pwa-cevrimdisi.png)

**Lighthouse:** Issue'da istenen PWA puanı alınamaz; Lighthouse 12 ile PWA kategorisi kaldırıldı. Yerine yukarıdaki kurulabilirlik denetimi kullanıldı. Telefonda elle kurulum denenmedi.
