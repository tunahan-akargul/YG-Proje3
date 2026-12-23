import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const ogrenciFindUnique = vi.fn()
vi.mock('../db.js', () => ({
  prisma: {
    ogrenci: { findUnique: ogrenciFindUnique },
  },
}))

const { createApp } = await import('../app.js')

const veriDizini = path.resolve(import.meta.dirname, '../../../docs/analiz/veri')
const oku = (f: string) => JSON.parse(readFileSync(path.join(veriDizini, f), 'utf8'))

const katalog = new Map<string, any>(
  oku('ders_katalogu.json').dersler.map((d: any) => [d.kod, d]),
)
const donemler = new Map<string, any>(
  oku('donemler.json').map((d: any, i: number) => [
    d.kod,
    { id: i + 1, kod: d.kod, yil: d.yil, tip: d.ad, sira: i + 1 },
  ]),
)

function sahteOgrenci(takmaId: string) {
  const o = oku('ogrenciler.json').ogrenciler.find((x: any) => x.id === takmaId)
  return {
    id: 2,
    takma_ad: o.takma_ad,
    sinif: o.sinif,
    hedef: o.hedef,
    ilgi_alanlari: o.ilgi_alanlari,
    ders_kayitlari: o.kayitlar.map((k: any, idx: number) => {
      const d = katalog.get(k.ders_kodu)
      const dn = donemler.get(k.donem)
      return {
        id: idx + 1,
        harf_notu: k.harf_notu,
        ders: { kod: d.kod, ad: d.ad, akts: d.akts, sinif: d.sinif, tur: d.tur },
        donem: dn,
      }
    }),
    donem_planlari: [
      {
        id: 10,
        durum: 'TASLAK',
        guncelleme_zamani: new Date('2026-12-22T10:00:00Z'),
        donem: donemler.get('2027-BAHAR'),
        detaylar: [
          {
            ders: { kod: 'MAT102', ad: 'Matematik II', akts: 6, tur: 'ZORUNLU' },
          },
        ],
      },
    ],
  }
}

afterEach(() => vi.restoreAllMocks())
beforeEach(() => vi.clearAllMocks())

describe('GET /api/ogrenciler/:id/gecmis (#14)', () => {
  it('AC-18 / FR-03: OGR-002 için GNO, tamamlanan AKTS, üst sınır ve son not kuralını doğru döner', async () => {
    ogrenciFindUnique.mockResolvedValue(sahteOgrenci('OGR-002'))

    const res = await request(createApp()).get('/api/ogrenciler/2/gecmis')
    expect(res.status).toBe(200)
    expect(res.body.ozet).toMatchObject({
      gno: 1.28,
      tamamlanan_akts: 41,
      max_akts: 24,
      planlanan_akts: 6,
    })

    const guz2025 = res.body.donemler.find((d: any) => d.donem_kodu === '2025-GUZ')
    const guz2026 = res.body.donemler.find((d: any) => d.donem_kodu === '2026-GUZ')
    const fizIlk = guz2025.dersler.find((d: any) => d.ders_kodu === 'FIZ101')
    const fizSon = guz2026.dersler.find((d: any) => d.ders_kodu === 'FIZ101')

    expect(fizIlk).toMatchObject({
      harf_notu: 'FF',
      durum: 'KALDI',
      son_not_mu: false,
      gecerli_not: 'DC',
      gecerli_durum: 'GECTI',
    })
    expect(fizSon).toMatchObject({
      harf_notu: 'DC',
      durum: 'GECTI',
      son_not_mu: true,
    })
    expect(res.body.planlanan_donemler).toHaveLength(1)
    expect(res.body.planlanan_donemler[0].donem_kodu).toBe('2027-BAHAR')
  })

  it('OGR-001 için beklenen özet değerlerini döner (3.60 / 109 / 35)', async () => {
    ogrenciFindUnique.mockResolvedValue(sahteOgrenci('OGR-001'))

    const res = await request(createApp()).get('/api/ogrenciler/1/gecmis')
    expect(res.status).toBe(200)
    expect(res.body.ozet).toMatchObject({
      gno: 3.6,
      tamamlanan_akts: 109,
      max_akts: 35,
    })
  })

  it('geçersiz id için 400, bulunmayan öğrenci için 404 döner', async () => {
    const bad = await request(createApp()).get('/api/ogrenciler/abc/gecmis')
    expect(bad.status).toBe(400)

    ogrenciFindUnique.mockResolvedValue(null)
    const missing = await request(createApp()).get('/api/ogrenciler/999/gecmis')
    expect(missing.status).toBe(404)
  })
})
