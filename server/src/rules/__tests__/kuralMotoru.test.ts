// Issue #16 tamamlanma ölçütlerini kanıtlayan testler (tam RT-01..RT-18 paketi #18 kapsamındadır).
// Ağ/AI/DB kullanmaz; docs/analiz/veri altındaki sentetik veriyi dosyadan okur
// (tsconfig rootDir'i bozmamak için JSON `import` edilmez).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { kontrolEt, saatMetni, VARSAYILAN_PARAMETRELER } from '../index.js'
import type { Donem, KatalogDersi, OgrenciKaydi } from '../tipler.js'

const veriDizini = path.resolve(import.meta.dirname, '../../../../docs/analiz/veri')
const oku = (dosya: string) => JSON.parse(readFileSync(path.join(veriDizini, dosya), 'utf8'))

const katalog: KatalogDersi[] = oku('ders_katalogu.json').dersler
// donemler.json'daki dizi sırası kronolojiktir; sira = indeks.
const donemler: Donem[] = oku('donemler.json').map(
  (d: { kod: string; ad: 'GUZ' | 'BAHAR' }, i: number) => ({ kod: d.kod, tip: d.ad, sira: i }),
)
const ogrenciler: {
  id: string
  kayitlar: { ders_kodu: string; donem: string; harf_notu: string }[]
}[] = oku('ogrenciler.json').ogrenciler

function calistir(
  ogrenciId: string,
  plan: string[],
  donemKodu = '2027-BAHAR',
  parametreler = VARSAYILAN_PARAMETRELER,
) {
  const o = ogrenciler.find((x) => x.id === ogrenciId)!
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
      donem_kodu: donemKodu,
      plan_ders_kodlari: plan,
    },
    parametreler,
  )
}

describe('Kural motoru (#16)', () => {
  it('AC-02: kalınmış ön koşullu ders KR-01 üretir (RT-04, FIZ101=FF)', () => {
    const s = calistir('OGR-003', ['BIL102', 'MAT102', 'MAT104', 'FIZ102', 'ING102'])
    expect(s.ihlaller).toContainEqual(
      expect.objectContaining({
        kural: 'KR-01',
        seviye: 'ENGEL',
        ders: 'FIZ102',
        eksik_onkosullar: ['FIZ101'],
      }),
    )
    expect(s.kesinlestirilebilir).toBe(false)
  })

  it('AC-02: hiç alınmamış ön koşullu ders KR-01 üretir (RT-08, BIL308 <- BIL204)', () => {
    const s = calistir('OGR-005', ['BIL202', 'BIL204', 'BIL308'])
    expect(s.ihlaller).toContainEqual(
      expect.objectContaining({ kural: 'KR-01', ders: 'BIL308', eksik_onkosullar: ['BIL204'] }),
    )
    expect(s.kesinlestirilebilir).toBe(false)
  })

  it('AC-03: AKTS üst sınırını aşan plan KR-02 ile işaretlenir (RT-05, 25/24)', () => {
    const s = calistir('OGR-002', ['MAT102', 'MAT104', 'FIZ102', 'BIL204', 'ING102'])
    expect(s.toplam_akts).toBe(25)
    expect(s.max_akts).toBe(24)
    expect(s.ihlaller.filter((i) => i.kural === 'KR-02')).toHaveLength(1)
    expect(s.kesinlestirilebilir).toBe(false)
  })

  it('AI olmadan: geçerli plan kesinleştirilebilir (RT-01), boş plan KR-11 + KR-03 ile geçersiz (RT-18)', () => {
    expect(calistir('OGR-001', ['BIL304', 'BIL302', 'BIL308', 'BIL408']).kesinlestirilebilir).toBe(
      true,
    )
    expect(
      calistir('OGR-004', [])
        .ihlaller.map((i) => i.kural)
        .sort(),
    ).toEqual(['KR-03', 'KR-11'])
  })

  it('KR-04 mesajı ortak aralığı içerir (RT-02, BIL304 SAL 09-12 / BIL306 SAL 10-12)', () => {
    const s = calistir('OGR-001', ['BIL304', 'BIL306', 'BIL302', 'BIL308'])
    const ihlal = s.ihlaller.find((i) => i.kural === 'KR-04')
    expect(ihlal?.ders).toBe('BIL304+BIL306')
    expect(ihlal?.mesaj).toContain('Salı 10:00–12:00')
  })

  it('saatMetni Time değerini UTC saat/dakikadan HH:MM yapar', () => {
    expect(saatMetni(new Date('1970-01-01T00:00:00Z'))).toBe('00:00')
    expect(saatMetni(new Date('1970-01-01T09:05:00Z'))).toBe('09:05')
  })

  it('FR-05.5: üst sınır parametresi değişince kod değişmeden davranış değişir', () => {
    const plan = ['MAT102', 'MAT104', 'FIZ102', 'BIL204', 'ING102']
    const gevsek = { ...VARSAYILAN_PARAMETRELER, aktsUstSinirSinamali: 26 }
    expect(
      calistir('OGR-002', plan, '2027-BAHAR', gevsek).ihlaller.some((i) => i.kural === 'KR-02'),
    ).toBe(false)
  })
})
