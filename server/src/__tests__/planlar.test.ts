import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// Testler gerçek DB'ye bağlanmaz; Prisma, route'taki select şekliyle aynı dönüşü verecek şekilde taklit edilir.
const ogrenciFindUnique = vi.fn()
const dersFindMany = vi.fn()
const donemFindMany = vi.fn()
vi.mock('../db.js', () => ({
  prisma: {
    ogrenci: { findUnique: ogrenciFindUnique },
    ders: { findMany: dersFindMany },
    donem: { findMany: donemFindMany },
  },
}))

const { createApp } = await import('../app.js')

const veriDizini = path.resolve(import.meta.dirname, '../../../docs/analiz/veri')
const oku = (f: string) => JSON.parse(readFileSync(path.join(veriDizini, f), 'utf8'))

// "HH:MM" → Prisma'nın @db.Time dönüşü (1970-01-01T..Z).
const zaman = (s: string) => new Date(`1970-01-01T${s}:00.000Z`)

const dbDersleri = oku('ders_katalogu.json').dersler.map((d: any) => ({
  kod: d.kod,
  ad: d.ad,
  akts: d.akts,
  acilma_donemi: d.acilma_donemi,
  min_tamamlanan_akts: d.min_tamamlanan_akts ?? null,
  onkosullar: d.onkosullar.map((k: string) => ({ onkosul: { kod: k } })),
  ders_saatleri: d.ders_saatleri.map((s: any) => ({
    gun: s.gun,
    baslangic: zaman(s.baslangic),
    bitis: zaman(s.bitis),
  })),
}))
const dbDonemleri = oku('donemler.json').map((d: any, i: number) => ({
  kod: d.kod,
  tip: d.ad,
  sira: i + 1,
}))
const dbOgrenci = (takmaId: string) => {
  const o = oku('ogrenciler.json').ogrenciler.find((x: any) => x.id === takmaId)
  return {
    id: 7,
    ders_kayitlari: o.kayitlar.map((k: any) => ({
      harf_notu: k.harf_notu,
      ders: { kod: k.ders_kodu },
      donem: { kod: k.donem },
    })),
  }
}

const dogrula = (govde: unknown) =>
  request(createApp())
    .post('/api/planlar/dogrula')
    .send(govde as object)

afterEach(() => vi.restoreAllMocks())

beforeEach(() => {
  vi.clearAllMocks()
  dersFindMany.mockResolvedValue(dbDersleri)
  donemFindMany.mockResolvedValue(dbDonemleri)
})

describe('POST /api/planlar/dogrula', () => {
  it('AC-03: AKTS sınırını aşan plan KR-02 ile işaretlenir (RT-05)', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-002'))
    const res = await dogrula({
      ogrenci_id: 7,
      donem_kodu: '2027-BAHAR',
      ders_kodlari: ['MAT102', 'MAT104', 'FIZ102', 'BIL204', 'ING102'],
    })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ toplam_akts: 25, max_akts: 24, kesinlestirilebilir: false })
    expect(res.body.ihlaller).toContainEqual(
      expect.objectContaining({ kural: 'KR-02', seviye: 'ENGEL' }),
    )
  })

  it('AC-02: ön koşulu eksik ders KR-01 üretir (RT-04, FIZ102 <- FIZ101)', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-003'))
    const res = await dogrula({
      ogrenci_id: 7,
      donem_kodu: '2027-BAHAR',
      ders_kodlari: ['BIL102', 'MAT102', 'MAT104', 'FIZ102', 'ING102'],
    })
    expect(res.status).toBe(200)
    expect(res.body.kesinlestirilebilir).toBe(false)
    expect(res.body.ihlaller).toContainEqual(
      expect.objectContaining({ kural: 'KR-01', ders: 'FIZ102', eksik_onkosullar: ['FIZ101'] }),
    )
  })

  it('katalog dışı kod şema tarafından reddedilmez, KR-08 ile yakalanır', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-001'))
    const res = await dogrula({
      ogrenci_id: 7,
      donem_kodu: '2027-BAHAR',
      ders_kodlari: ['BIL304', 'BIL999'],
    })
    expect(res.status).toBe(200)
    expect(res.body.ihlaller).toContainEqual(
      expect.objectContaining({ kural: 'KR-08', ders: 'BIL999' }),
    )
  })

  it('geçersiz gövde 400 döner', async () => {
    const res = await dogrula({ ogrenci_id: -1, donem_kodu: '2027-KIS', ders_kodlari: 'BIL101' })
    expect(res.status).toBe(400)
    expect(res.body.error).toEqual(expect.any(String))
    expect(res.body.ayrintilar).toBeInstanceOf(Array)
    expect(ogrenciFindUnique).not.toHaveBeenCalled()
  })

  it('bozuk JSON gövdesi 400 ve JSON döner, yığın izi sızdırmaz', async () => {
    const res = await request(createApp())
      .post('/api/planlar/dogrula')
      .set('Content-Type', 'application/json')
      .send('{bozuk')
    expect(res.status).toBe(400)
    expect(res.headers['content-type']).toMatch(/json/)
    expect(res.text).not.toMatch(/\sat\s|\/home\/|node_modules/)
    expect(res.body).toEqual({ error: 'Geçersiz istek gövdesi.' })
  })

  it('bilinmeyen dönem kodu 400 döner', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-001'))
    const res = await dogrula({ ogrenci_id: 7, donem_kodu: '2099-GUZ', ders_kodlari: [] })
    expect(res.status).toBe(400)
  })

  it('olmayan öğrenci 404 döner', async () => {
    ogrenciFindUnique.mockResolvedValue(null)
    const res = await dogrula({
      ogrenci_id: 999,
      donem_kodu: '2027-BAHAR',
      ders_kodlari: ['BIL101'],
    })
    expect(res.status).toBe(404)
  })

  it('beklenmeyen DB hatası 500 döner ve iç ayrıntı sızdırmaz', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    ogrenciFindUnique.mockRejectedValue(new Error('gizli bağlantı ayrıntısı'))
    const res = await dogrula({ ogrenci_id: 7, donem_kodu: '2027-BAHAR', ders_kodlari: [] })
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Sunucu hatası' })
  })
})
