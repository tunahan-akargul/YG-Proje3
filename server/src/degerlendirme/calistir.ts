// P3-17 (#36): vaka setini GERÇEK sağlayıcıyla çalıştırır ve ölçümleri JSON olarak kaydeder.
// Çalıştırma: npm run ai:degerlendir -w server   (server/.env içinde AI_PROVIDER ve AI_API_KEY gerekir)
// Veri tabanı kullanmaz. İlgililik ve açıklanabilirlik puanını bir kişi verir; betik puan üretmez.
import 'dotenv/config'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as bekle } from 'node:timers/promises'
import type { DogrulamaBaglami } from '../ai/dogrulama.js'
import { aiGirdisiOlustur } from '../ai/girdi.js'
import { AiHatasi } from '../ai/hatalar.js'
import { oneriUret } from '../ai/oneriServisi.js'
import { PROMPT_SURUMU } from '../ai/prompt.js'
import { geminiSaglayici, saglayiciSec, type AiSaglayici } from '../ai/saglayici.js'
import { VAKALAR, type DegerlendirmeVakasi } from './vakalar.js'

const DONEM = '2027-BAHAR'
const TEKRAR = 3 // tutarlılık için aynı girdi birden fazla kez sorulur
const ARA_MS = 4_000 // ücretsiz katmanın dakika sınırına takılmamak için

const docs = path.resolve(import.meta.dirname, '../../../docs')
const oku = (dosya: string) =>
  JSON.parse(readFileSync(path.join(docs, 'analiz/veri', dosya), 'utf8'))

interface OrnekDers {
  kod: string
  tur: 'ZORUNLU' | 'SECMELI'
  etiketler: string[]
}
const { dersler } = oku('ders_katalogu.json') as {
  dersler: (OrnekDers & DogrulamaBaglami['katalog'][number])[]
}
const donemler: DogrulamaBaglami['donemler'] = oku('donemler.json').map(
  (d: { kod: string; ad: 'GUZ' | 'BAHAR' }, i: number) => ({ kod: d.kod, tip: d.ad, sira: i + 1 }),
)
const { ogrenciler } = oku('ogrenciler.json') as {
  ogrenciler: {
    id: string
    sinif: number
    hedef: string
    ilgi_alanlari: string[]
    kayitlar: { ders_kodu: string; donem: string; harf_notu: string }[]
  }[]
}

function hazirla(vaka: DegerlendirmeVakasi) {
  const o = ogrenciler.find((x) => x.id === vaka.ogrenci)!
  const baglam: DogrulamaBaglami = {
    ogrenci_kayitlari: o.kayitlar.map((k) => ({
      ders_kodu: k.ders_kodu,
      donem_kodu: k.donem,
      harf_notu: k.harf_notu,
    })),
    katalog: dersler,
    donemler,
    donem_kodu: DONEM,
    mevcut_plan_kodlari: [],
  }
  const girdi = aiGirdisiOlustur({
    hedef: vaka.hedef ?? o.hedef,
    ilgi_alanlari: o.ilgi_alanlari,
    sinif: o.sinif,
    ders_bilgisi: new Map(dersler.map((d) => [d.kod, { tur: d.tur, etiketler: d.etiketler }])),
    baglam,
  })
  return { baglam, girdi }
}

async function dene(saglayici: AiSaglayici, vaka: DegerlendirmeVakasi) {
  const { baglam, girdi } = hazirla(vaka)
  const baslangic = Date.now()
  try {
    const oneri = await oneriUret(saglayici, girdi, baglam)
    return { sure_ms: Date.now() - baslangic, max_akts: girdi.kisitlar.max_akts, oneri }
  } catch (err) {
    if (!(err instanceof AiHatasi)) throw err
    return { sure_ms: Date.now() - baslangic, hata: err.kod }
  }
}
type Deneme = Awaited<ReturnType<typeof dene>>

/** Denemelerin önerdiği ders kümelerinin ikili Jaccard benzerliği ortalaması (1 = hep aynı dersler). */
export function tutarlilik(kumeler: string[][]): number | null {
  const oranlar: number[] = []
  kumeler.forEach((a, i) =>
    kumeler.slice(i + 1).forEach((b) => {
      const birlesim = new Set([...a, ...b])
      const ortak = a.filter((k) => b.includes(k)).length
      oranlar.push(birlesim.size === 0 ? 1 : ortak / birlesim.size)
    }),
  )
  if (oranlar.length === 0) return null
  return Math.round((oranlar.reduce((t, o) => t + o, 0) / oranlar.length) * 100) / 100
}

async function main() {
  const saglayici = saglayiciSec()
  if (!saglayici) {
    throw new Error('Önce server/.env içinde AI_PROVIDER=gemini ve AI_API_KEY tanımlayın.')
  }

  const vakalar = []
  for (const vaka of VAKALAR) {
    const denemeler: Deneme[] = []
    for (let i = 0; i < TEKRAR; i++) {
      denemeler.push(await dene(saglayici, vaka))
      await bekle(ARA_MS)
    }
    const oneriler = denemeler.flatMap((d) => (d.oneri ? [d.oneri] : []))
    const oran = tutarlilik(oneriler.map((o) => o.detaylar.map((d) => d.onerilen_kod)))
    vakalar.push({ ...vaka, tutarlilik: oran, denemeler })
    console.log(`${vaka.id}: ${oneriler.length}/${TEKRAR} yanıt, tutarlılık ${oran ?? '-'}`)
  }

  // E-07: gerçek uca geçersiz anahtarla gidilir; servis kullanılamıyorken güvenli hata beklenir.
  const kesinti = await dene(geminiSaglayici('gecersiz-anahtar', saglayici.model_adi), VAKALAR[0]!)
  console.log(`E-07: ${kesinti.hata ?? 'HATA BEKLENİYORDU'}`)

  const dosya = path.join(docs, 'test/ai-degerlendirme-sonuclari.json')
  const sonuc = {
    tarih: new Date().toISOString(),
    model: saglayici.model_adi,
    prompt_surumu: PROMPT_SURUMU,
    donem: DONEM,
    vakalar,
    kesinti: { id: 'E-07', ...kesinti },
  }
  writeFileSync(dosya, `${JSON.stringify(sonuc, null, 2)}\n`)
  console.log(`Kaydedildi: ${dosya}`)
}

if (import.meta.filename === process.argv[1]) await main()
