// Saf hesaplama fonksiyonları (H-01..H-07). I/O yok; FR-01.4 doğrulaması da bunları kullanır.
import { VARSAYILAN_PARAMETRELER, type KuralParametreleri } from './parametreler.js'
import type { DersSaati, Donem, KatalogDersi, OgrenciKaydi } from './tipler.js'

/**
 * V-02: yalnızca plan döneminden ÖNCEKİ dönemlerin kayıtları hesaba katılır.
 * Plan dönemi ve sonrası (devam eden/gelecek) kayıtlar elenir. Dönem listesinde
 * olmayan bir dönem kodu güvenli tarafta kalmak için yok sayılır.
 */
export function oncekiKayitlar(
  kayitlar: OgrenciKaydi[],
  donemler: Donem[],
  planDonemKodu: string,
): OgrenciKaydi[] {
  const plan = donemler.find((d) => d.kod === planDonemKodu)
  if (!plan) throw new Error(`Bilinmeyen plan dönemi: ${planDonemKodu}`)
  const sira = new Map(donemler.map((d) => [d.kod, d.sira]))
  return kayitlar.filter((k) => {
    const s = sira.get(k.donem_kodu)
    return s !== undefined && s < plan.sira
  })
}

/** H-01: ders başına en son dönemde alınan not. Aynı dönemde iki kayıt varsa dizideki sonuncu. */
export function sonNotlar(kayitlar: OgrenciKaydi[], donemler: Donem[]): Map<string, string> {
  const sira = new Map(donemler.map((d) => [d.kod, d.sira]))
  const enSon = new Map<string, { sira: number; not: string }>()
  for (const k of kayitlar) {
    const s = sira.get(k.donem_kodu)
    if (s === undefined) continue
    const onceki = enSon.get(k.ders_kodu)
    if (!onceki || s >= onceki.sira) enSon.set(k.ders_kodu, { sira: s, not: k.harf_notu })
  }
  return new Map([...enSon].map(([kod, v]) => [kod, v.not]))
}

export function gecerMi(
  harfNotu: string | undefined,
  p: KuralParametreleri = VARSAYILAN_PARAMETRELER,
): boolean {
  return harfNotu !== undefined && p.gecerNotlar.includes(harfNotu)
}

/** H-02: Σ(akts×katsayı)/Σakts, 2 ondalık; notu (katalogda karşılığı olan) yoksa null. */
export function hesaplaGno(
  sonNotHaritasi: Map<string, string>,
  katalog: KatalogDersi[],
  p: KuralParametreleri = VARSAYILAN_PARAMETRELER,
): number | null {
  const akts = new Map(katalog.map((d) => [d.kod, d.akts]))
  let agirlikli = 0
  let toplam = 0
  for (const [kod, harf] of sonNotHaritasi) {
    const a = akts.get(kod)
    const katsayi = p.katsayilar[harf]
    if (a === undefined || katsayi === undefined) continue
    agirlikli += a * katsayi
    toplam += a
  }
  if (toplam === 0) return null
  return Math.round((agirlikli * 100) / toplam) / 100
}

/** H-03: son notu geçer olan derslerin AKTS toplamı. */
export function tamamlananAkts(
  sonNotHaritasi: Map<string, string>,
  katalog: KatalogDersi[],
  p: KuralParametreleri = VARSAYILAN_PARAMETRELER,
): number {
  const akts = new Map(katalog.map((d) => [d.kod, d.akts]))
  let t = 0
  for (const [kod, harf] of sonNotHaritasi) if (gecerMi(harf, p)) t += akts.get(kod) ?? 0
  return t
}

/** H-04: GNO'ya göre dönem AKTS üst sınırı. Eşikler parametreden gelir. */
export function ustAktsSiniri(
  gno: number | null,
  p: KuralParametreleri = VARSAYILAN_PARAMETRELER,
): number {
  if (gno === null) return p.aktsUstSinirGnoTanimsiz
  if (gno >= p.esikYuksekGno) return p.aktsUstSinirYuksek
  if (gno >= p.esikSinamaliGno) return p.aktsUstSinirNormal
  return p.aktsUstSinirSinamali
}

/** H-06: katalogda olan dersler; mükerrer kod bir kez sayılır. */
export function planToplamAkts(planKodlari: string[], katalog: KatalogDersi[]): number {
  const akts = new Map(katalog.map((d) => [d.kod, d.akts]))
  let t = 0
  for (const kod of new Set(planKodlari)) t += akts.get(kod) ?? 0
  return t
}

/** 'HH:MM' → gün başından dakika. Biçim bozuksa NaN ile sessizce yanlış sonuç vermek yerine hata fırlatır. */
export function dakika(hhmm: string): number {
  const eslesme = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm)
  if (!eslesme) throw new Error(`Geçersiz saat biçimi (HH:MM bekleniyor): ${hhmm}`)
  return Number(eslesme[1]) * 60 + Number(eslesme[2])
}

/** Dakikayı 'HH:MM' metnine çevirir (mesajlarda kullanılır). */
export function dakikaMetni(dk: number): string {
  return `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`
}

/** H-07: aynı gün ve bas1 < bit2 && bas2 < bit1. Uç uca (12:00–12:00) çakışma değildir. */
export function saatCakisirMi(a: DersSaati, b: DersSaati): boolean {
  return (
    a.gun === b.gun &&
    dakika(a.baslangic) < dakika(b.bitis) &&
    dakika(b.baslangic) < dakika(a.bitis)
  )
}

/** İki dersin herhangi bir saat çifti çakışıyorsa true. */
export function derslerCakisirMi(a: KatalogDersi, b: KatalogDersi): boolean {
  return a.ders_saatleri.some((x) => b.ders_saatleri.some((y) => saatCakisirMi(x, y)))
}
