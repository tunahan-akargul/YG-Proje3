import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const ogrenciFindUnique = vi.fn()
const dersFindMany = vi.fn()
const donemFindMany = vi.fn()
const donemPlaniFindUnique = vi.fn()
const donemPlaniUpsert = vi.fn()
const donemPlaniDetayDeleteMany = vi.fn()
const donemPlaniDetayCreateMany = vi.fn()
const transaction = vi.fn(async (fn: (tx: any) => Promise<any>) =>
  fn({
    donemPlani: { upsert: donemPlaniUpsert },
    donemPlaniDetay: {
      deleteMany: donemPlaniDetayDeleteMany,
      createMany: donemPlaniDetayCreateMany,
    },
  }),
)

vi.mock('../db.js', () => ({
  prisma: {
    ogrenci: { findUnique: ogrenciFindUnique },
    ders: { findMany: dersFindMany },
    donem: { findMany: donemFindMany },
    donemPlani: { findUnique: donemPlaniFindUnique },
    $transaction: transaction,
  },
}))

const { createApp } = await import('../app.js')

const veriDizini = path.resolve(import.meta.dirname, '../../../docs/analiz/veri')
const oku = (f: string) => JSON.parse(readFileSync(path.join(veriDizini, f), 'utf8'))
const zaman = (s: string) => new Date(`1970-01-01T${s}:00.000Z`)

const dbDersleri = oku('ders_katalogu.json').dersler.map((d: any, idx: number) => ({
  id: idx + 1,
  kod: d.kod,
  ad: d.ad,
  akts: d.akts,
  sinif: d.sinif,
  acilma_donemi: d.acilma_donemi,
  tur: d.tur,
  min_tamamlanan_akts: d.min_tamamlanan_akts ?? null,
  etiketler: d.etiketler,
  onkosullar: d.onkosullar.map((k: string) => ({ onkosul: { kod: k } })),
  ders_saatleri: d.ders_saatleri.map((s: any) => ({
    gun: s.gun,
    baslangic: zaman(s.baslangic),
    bitis: zaman(s.bitis),
  })),
}))

const dbDonemleri = oku('donemler.json').map((d: any, i: number) => ({
  id: i + 1,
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

afterEach(() => vi.restoreAllMocks())

beforeEach(() => {
  vi.clearAllMocks()
  dersFindMany.mockResolvedValue(dbDersleri)
  donemFindMany.mockResolvedValue(dbDonemleri)
  donemPlaniDetayDeleteMany.mockResolvedValue({ count: 0 })
  donemPlaniDetayCreateMany.mockResolvedValue({ count: 1 })
})

describe('Dönem planı okuma, kaydetme ve katalog uçları (#15)', () => {
  it('GET /api/planlar/katalog ders listesini saatleriyle döner', async () => {
    const res = await request(createApp()).get('/api/planlar/katalog')
    expect(res.status).toBe(200)
    expect(res.body.length).toBeGreaterThan(0)
    expect(res.body[0]).toMatchObject({
      kod: expect.any(String),
      ad: expect.any(String),
      akts: expect.any(Number),
      onkosullar: expect.any(Array),
    })
  })

  it('AC-01: GET /api/planlar kayıtlı planı ve kural sonucunu geri yükler', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-003'))
    donemPlaniFindUnique.mockResolvedValue({
      id: 42,
      ogrenci_id: 7,
      donem_id: 8,
      durum: 'TASLAK',
      kaynak_oneri_id: null,
      guncelleme_zamani: new Date('2026-12-22T12:00:00Z'),
      detaylar: [{ ders: { kod: 'BIL102' } }, { ders: { kod: 'MAT102' } }],
    })

    const res = await request(createApp()).get('/api/planlar?ogrenci_id=7&donem_kodu=2027-BAHAR')
    expect(res.status).toBe(200)
    expect(res.body.plan).toMatchObject({
      id: 42,
      durum: 'TASLAK',
      ders_kodlari: ['BIL102', 'MAT102'],
    })
    expect(res.body.kontrol.toplam_akts).toBeGreaterThan(0)
  })

  it('FR-04.2: ENGEL ihlali olan plan TASLAK kaydedilebilir, KESINLESTIRILDI 422 döner', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-002'))
    const rt05 = {
      ogrenci_id: 7,
      donem_kodu: '2027-BAHAR',
      ders_kodlari: ['MAT102', 'MAT104', 'FIZ102', 'BIL204', 'ING102'],
    }

    const redRes = await request(createApp())
      .put('/api/planlar')
      .send({ ...rt05, durum: 'KESINLESTIRILDI' })
    expect(redRes.status).toBe(422)
    expect(redRes.body.kontrol.kesinlestirilebilir).toBe(false)
    expect(transaction).not.toHaveBeenCalled()

    donemPlaniUpsert.mockResolvedValue({
      id: 55,
      ogrenci_id: 7,
      donem_id: 8,
      durum: 'TASLAK',
      kaynak_oneri_id: null,
      guncelleme_zamani: new Date('2026-12-22T12:05:00Z'),
    })

    const taslakRes = await request(createApp())
      .put('/api/planlar')
      .send({ ...rt05, durum: 'TASLAK' })
    expect(taslakRes.status).toBe(200)
    expect(taslakRes.body).toMatchObject({ id: 55, durum: 'TASLAK' })
    expect(taslakRes.body.kontrol.ihlaller.some((i: any) => i.kural === 'KR-02')).toBe(true)
  })

  it('geçerli plan KESINLESTIRILDI olarak kaydedilir', async () => {
    ogrenciFindUnique.mockResolvedValue(dbOgrenci('OGR-003'))
    donemPlaniUpsert.mockResolvedValue({
      id: 60,
      ogrenci_id: 7,
      donem_id: 8,
      durum: 'KESINLESTIRILDI',
      kaynak_oneri_id: null,
      guncelleme_zamani: new Date('2026-12-22T12:10:00Z'),
    })

    const res = await request(createApp())
      .put('/api/planlar')
      .send({
        ogrenci_id: 7,
        donem_kodu: '2027-BAHAR',
        ders_kodlari: ['BIL102', 'MAT102', 'MAT104', 'ING102'],
        durum: 'KESINLESTIRILDI',
      })
    expect(res.status).toBe(200)
    expect(res.body.durum).toBe('KESINLESTIRILDI')
    expect(res.body.kontrol.kesinlestirilebilir).toBe(true)
  })
})
