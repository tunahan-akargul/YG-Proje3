
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { kontrolEt, VARSAYILAN_PARAMETRELER } from '../index.js'
import type { Donem, KatalogDersi, OgrenciKaydi } from '../tipler.js'

const veriDizini = path.resolve(import.meta.dirname, '../../../../docs/analiz/veri')
const oku = (dosya: string) =>
  JSON.parse(readFileSync(path.join(veriDizini, dosya), 'utf8'))

const katalog: KatalogDersi[] = oku('ders_katalogu.json').dersler

const donemler: Donem[] = oku('donemler.json').map(
  (d: { kod: string; ad: 'GUZ' | 'BAHAR' }, i: number) => ({
    kod: d.kod,
    tip: d.ad,
    sira: i,
  }),
)

const ogrenciler = oku('ogrenciler.json').ogrenciler
const vakalar = oku('kural_test_vakalari.json')

function testEt(vakaId: string) {
  const vaka = vakalar.find((v: { id: string }) => v.id === vakaId)
  if (!vaka) throw new Error(`Test vakası bulunamadı: ${vakaId}`)

  const ogrenci = ogrenciler.find(
    (o: { id: string }) => o.id === vaka.ogrenci_id,
  )
  if (!ogrenci) throw new Error(`Öğrenci bulunamadı: ${vaka.ogrenci_id}`)

  const kayitlar: OgrenciKaydi[] = ogrenci.kayitlar.map(
    (k: { ders_kodu: string; donem: string; harf_notu: string }) => ({
      ders_kodu: k.ders_kodu,
      donem_kodu: k.donem,
      harf_notu: k.harf_notu,
    }),
  )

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

const kuralSenaryolari = [
  { kural: 'KR-01', gecersiz: 'RT-03' },
  { kural: 'KR-02', gecersiz: 'RT-05' },
  { kural: 'KR-03', gecersiz: 'RT-17' },
  { kural: 'KR-04', gecersiz: 'RT-02' },
  { kural: 'KR-05', gecersiz: 'RT-11' },
  { kural: 'KR-06', gecersiz: 'RT-07' },
  { kural: 'KR-07', gecersiz: 'RT-12' },
  { kural: 'KR-08', gecersiz: 'RT-13' },
  { kural: 'KR-09', gecersiz: 'RT-14' },
  { kural: 'KR-10', gecersiz: 'RT-06' },
  { kural: 'KR-11', gecersiz: 'RT-18' },
]

describe('Kural motoru kapsam testleri (P3-03)', () => {
  for (const senaryo of kuralSenaryolari) {
    it(`${senaryo.kural}: geçerli senaryo`, () => {
      const sonuc = testEt('RT-01')

      expect(
        sonuc.ihlaller.some((i) => i.kural === senaryo.kural),
      ).toBe(false)
    })

    it(`${senaryo.kural}: geçersiz senaryo`, () => {
      const sonuc = testEt(senaryo.gecersiz)

      expect(
        sonuc.ihlaller.some((i) => i.kural === senaryo.kural),
      ).toBe(true)
    })
  }

  it('18 test vakasının beklenen sonuçlarını doğrular', () => {
    for (const vaka of vakalar) {
      const sonuc = testEt(vaka.id)

      expect(sonuc.toplam_akts, vaka.id).toBe(vaka.beklenen.toplam_akts)
      expect(sonuc.max_akts, vaka.id).toBe(vaka.beklenen.max_akts)
      expect(sonuc.kesinlestirilebilir, vaka.id).toBe(
        vaka.beklenen.kesinlestirilebilir,
      )

      const gercekKurallar = sonuc.ihlaller
        .map((i) => i.kural)
        .sort()

      const beklenenKurallar = vaka.beklenen.ihlaller
        .map((i: { kural: string }) => i.kural)
        .sort()

      expect(gercekKurallar, vaka.id).toEqual(beklenenKurallar)
    }
  })
})
