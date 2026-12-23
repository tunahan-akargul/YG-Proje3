// Issue #18: docs/analiz/veri/kural_test_vakalari.json içindeki RT-01..RT-18 vakalarının
// TAMAMI kural motoruna verilir ve beklenen sonuçla karşılaştırılır (AC-02, AC-03, AC-05, AC-09, AC-10).
// Ağ/AI/DB kullanmaz. Bu dosya vaka verisini okuduğu için yeni vaka eklemek test kodunu değiştirmez.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { kontrolEt, VARSAYILAN_PARAMETRELER } from '../index.js'
import type { Donem, Ihlal, KatalogDersi, KuralKodu, OgrenciKaydi } from '../tipler.js'

const veriDizini = path.resolve(import.meta.dirname, '../../../../docs/analiz/veri')
const oku = (dosya: string) => JSON.parse(readFileSync(path.join(veriDizini, dosya), 'utf8'))

interface BeklenenIhlal {
  kural: KuralKodu
  seviye: 'ENGEL' | 'UYARI'
  ders?: string
  eksik_onkosullar?: string[]
}
interface Vaka {
  id: string
  aciklama: string
  ogrenci_id: string
  donem: string
  plan: string[]
  beklenen: {
    toplam_akts: number
    max_akts: number
    kesinlestirilebilir: boolean
    ihlaller: BeklenenIhlal[]
  }
}

const vakalar: Vaka[] = oku('kural_test_vakalari.json')
const katalog: KatalogDersi[] = oku('ders_katalogu.json').dersler
const donemler: Donem[] = oku('donemler.json').map(
  (d: { kod: string; ad: 'GUZ' | 'BAHAR' }, i: number) => ({ kod: d.kod, tip: d.ad, sira: i }),
)
const ogrenciler: {
  id: string
  kayitlar: { ders_kodu: string; donem: string; harf_notu: string }[]
}[] = oku('ogrenciler.json').ogrenciler

function calistir(vaka: Vaka) {
  const o = ogrenciler.find((x) => x.id === vaka.ogrenci_id)!
  const kayitlar: OgrenciKaydi[] = o.kayitlar.map((k) => ({
    ders_kodu: k.ders_kodu,
    donem_kodu: k.donem,
    harf_notu: k.harf_notu,
  }))
  return kontrolEt(
    {
      ogrenci_kayitlari: kayitlar,
      katalog,
      donemler,
      donem_kodu: vaka.donem,
      plan_ders_kodlari: vaka.plan,
    },
    VARSAYILAN_PARAMETRELER,
  )
}

// Karşılaştırmada yalnızca vaka dosyasında yazılı alanlar esas alınır; mesaj metni sabitlenmez.
const anahtar = (i: Pick<Ihlal, 'kural' | 'seviye' | 'ders' | 'eksik_onkosullar'>) =>
  JSON.stringify([i.kural, i.seviye, i.ders ?? null, i.eksik_onkosullar ?? null])

describe('Kural test vakaları (RT-01..RT-18)', () => {
  it('vaka dosyası 18 vaka içerir', () => {
    expect(vakalar.map((v) => v.id)).toEqual(
      Array.from({ length: 18 }, (_, i) => `RT-${String(i + 1).padStart(2, '0')}`),
    )
  })

  it.each(vakalar.map((v) => [v.id, v.aciklama, v] as const))('%s — %s', (_id, _ad, vaka) => {
    const s = calistir(vaka)
    expect(s.toplam_akts).toBe(vaka.beklenen.toplam_akts)
    expect(s.max_akts).toBe(vaka.beklenen.max_akts)
    expect(s.kesinlestirilebilir).toBe(vaka.beklenen.kesinlestirilebilir)
    expect(s.ihlaller.map(anahtar).sort()).toEqual(vaka.beklenen.ihlaller.map(anahtar).sort())
  })

  it('kesinleştirilebilirlik yalnızca ENGEL ihlali olup olmamasına bağlıdır (UYARI engellemez)', () => {
    for (const vaka of vakalar) {
      const s = calistir(vaka)
      expect(s.kesinlestirilebilir).toBe(!s.ihlaller.some((i) => i.seviye === 'ENGEL'))
    }
  })

  it('11 kuralın her biri en az bir vakada tetiklenir (kapsam)', () => {
    const tetiklenen = new Set(vakalar.flatMap((v) => calistir(v).ihlaller.map((i) => i.kural)))
    const tumu = Array.from({ length: 11 }, (_, i) => `KR-${String(i + 1).padStart(2, '0')}`)
    expect([...tetiklenen].sort()).toEqual(tumu)
  })
})
