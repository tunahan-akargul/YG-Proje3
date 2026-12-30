// AI'a gidecek asgari girdinin hazırlanması (ai-tasarimi.md §3, NFR-09).
// Saf fonksiyonlar: DB, ağ ve ortam değişkeni kullanmaz.
import {
  gecerMi,
  kontrolEt,
  oncekiKayitlar,
  sonNotlar,
  VARSAYILAN_PARAMETRELER,
  type DersSaati,
  type DonemTipi,
  type KuralKodu,
} from '../rules/index.js'
import type { DogrulamaBaglami } from './dogrulama.js'

export interface AdayDers {
  kod: string
  ad: string
  akts: number
  tur: 'ZORUNLU' | 'SECMELI'
  etiketler: string[]
  ders_saatleri: DersSaati[]
}

/** docs/analiz/sema/ai_girdi.schema.json karşılığı. Kimlik, takma ad, not ve GNO alanı YOKTUR. */
export interface AiGirdisi {
  istek_surumu: '1.0'
  donem: { kod: string; tip: DonemTipi }
  hedef: string
  ilgi_alanlari: string[]
  sinif: number
  tamamlanan_dersler: string[]
  kalinan_dersler: string[]
  aday_dersler: AdayDers[]
  kisitlar: { min_akts: number; max_akts: number; mevcut_plan: string[] }
}

const GIZLI = '[GİZLENDİ]'
const E_POSTA = /[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g
// Telefon ve TC kimlik no: ayraçlı ya da ayraçsız, toplam 10 veya daha fazla rakam.
const UZUN_SAYI = /\+?\(?\d(?:[\s().-]*\d){9,}/g

/** Kişisel veri kalıplarını gizler; <hedef> bloğunu kapatabilecek < ve > işaretlerini siler (NFR-12). */
export function hedefMaskele(metin: string): string {
  return metin
    .replace(E_POSTA, GIZLI)
    .replace(UZUN_SAYI, GIZLI)
    .replace(/[<>]/g, ' ')
    .slice(0, 500)
}

const HARFLER: Record<string, string> = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c' }

/**
 * "Yapay Zekâ" → "yapay-zeka". Çıktı şeması yalnızca `ilgi:[a-z-]+` kabul eder; etiket ham
 * gönderilseydi model onu aynen geri yazar ve geçerli bir öneri SEMA hatasına düşerdi.
 */
export function etiketSadelestir(etiket: string): string {
  return etiket
    .toLocaleLowerCase('tr')
    .replace(/[ığüşöç]/g, (h) => HARFLER[h]!)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const ON_FILTRE = new Set<KuralKodu>(['KR-01', 'KR-05', 'KR-06', 'KR-08', 'KR-09'])

export interface GirdiKaynagi {
  hedef: string
  ilgi_alanlari: string[]
  sinif: number
  /** Kod → AI'a gönderilecek ek ders bilgisi. */
  ders_bilgisi: Map<string, { tur: AdayDers['tur']; etiketler: string[] }>
  baglam: DogrulamaBaglami
}

export function aiGirdisiOlustur(kaynak: GirdiKaynagi): AiGirdisi {
  const { mevcut_plan_kodlari, ...kuralVerisi } = kaynak.baglam
  const { katalog, donemler, donem_kodu, ogrenci_kayitlari } = kuralVerisi
  const donem = donemler.find((d) => d.kod === donem_kodu)
  if (!donem) throw new Error(`Bilinmeyen plan dönemi: ${donem_kodu}`)

  const denetle = (plan_ders_kodlari: string[]) => kontrolEt({ ...kuralVerisi, plan_ders_kodlari })
  // Ön filtre: AI yalnızca kural motorunun izin verdiği derslerden seçebilir (§2.1).
  const adaylar = katalog.filter(
    (d) =>
      !mevcut_plan_kodlari.includes(d.kod) &&
      !denetle([d.kod]).ihlaller.some((i) => i.ders === d.kod && ON_FILTRE.has(i.kural)),
  )

  const notlar = sonNotlar(oncekiKayitlar(ogrenci_kayitlari, donemler, donem_kodu), donemler)
  const kodlar = [...notlar.keys()].sort()

  return {
    istek_surumu: '1.0',
    donem: { kod: donem.kod, tip: donem.tip },
    hedef: hedefMaskele(kaynak.hedef),
    ilgi_alanlari: [
      ...new Set(
        kaynak.ilgi_alanlari
          .filter((e) => hedefMaskele(e) === e)
          .map(etiketSadelestir)
          .filter((e) => e !== ''),
      ),
    ],
    sinif: kaynak.sinif,
    tamamlanan_dersler: kodlar.filter((k) => gecerMi(notlar.get(k))),
    kalinan_dersler: kodlar.filter((k) => !gecerMi(notlar.get(k))),
    aday_dersler: adaylar.map((d) => ({
      kod: d.kod,
      ad: d.ad,
      akts: d.akts,
      tur: kaynak.ders_bilgisi.get(d.kod)!.tur,
      etiketler: kaynak.ders_bilgisi.get(d.kod)!.etiketler,
      ders_saatleri: d.ders_saatleri,
    })),
    kisitlar: {
      min_akts: VARSAYILAN_PARAMETRELER.aktsAltSinir,
      max_akts: denetle(mevcut_plan_kodlari).max_akts,
      mevcut_plan: mevcut_plan_kodlari,
    },
  }
}
