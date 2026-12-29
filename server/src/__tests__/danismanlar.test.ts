import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const danismanFindMany = vi.fn()
const danismanFindUnique = vi.fn()
const ogrenciFindMany = vi.fn()
const ogrenciFindUnique = vi.fn()
const ogrenciFindUniqueOrThrow = vi.fn()
const dersFindMany = vi.fn()
const donemFindMany = vi.fn()
const aiOneriFindMany = vi.fn()
vi.mock('../db.js', () => ({
  prisma: {
    danisman: { findMany: danismanFindMany, findUnique: danismanFindUnique },
    ogrenci: {
      findMany: ogrenciFindMany,
      findUnique: ogrenciFindUnique,
      findUniqueOrThrow: ogrenciFindUniqueOrThrow,
    },
    ders: { findMany: dersFindMany },
    donem: { findMany: donemFindMany },
    aiOneri: { findMany: aiOneriFindMany },
  },
}))

const { createApp } = await import('../app.js')

const veriDizini = path.resolve(import.meta.dirname, '../../../docs/analiz/veri')
const oku = (f: string) => JSON.parse(readFileSync(path.join(veriDizini, f), 'utf8'))
const zaman = (s: string) => new Date(`1970-01-01T${s}:00.000Z`)

const hamDersler = oku('ders_katalogu.json').dersler
const { ogrenciler, danismanlar } = oku('ogrenciler.json')
const danismanId = (kod: string) => danismanlar.findIndex((d: any) => d.id === kod) + 1

const dbDersleri = hamDersler.map((d: any) => ({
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

const planlar: Record<string, { durum: string; kodlar: string[] }> = {
  'OGR-001': { durum: 'KESINLESTIRILDI', kodlar: ['BIL304', 'BIL308', 'BIL302'] },
  'OGR-002': { durum: 'TASLAK', kodlar: ['MAT102', 'MAT104', 'FIZ102', 'BIL204', 'ING102'] },
  'OGR-003': { durum: 'TASLAK', kodlar: ['BIL102'] },
}

const dbOgrencileri = ogrenciler.map((o: any, i: number) => ({
  id: i + 1,
  danisman_id: danismanId(o.danisman_id),
  takma_ad: o.takma_ad,
  sinif: o.sinif,
  hedef: o.hedef,
  ilgi_alanlari: o.ilgi_alanlari,
  ders_kayitlari: o.kayitlar.map((k: any) => ({
    harf_notu: k.harf_notu,
    ders: { kod: k.ders_kodu },
    donem: { kod: k.donem },
  })),
  donem_planlari: planlar[o.id]
    ? [
        {
          id: 100 + i,
          durum: planlar[o.id]!.durum,
          guncelleme_zamani: new Date('2026-12-28T10:00:00Z'),
          donem: { kod: '2027-BAHAR', sira: 8 },
          detaylar: planlar[o.id]!.kodlar.map((kod) => {
            const { ad, akts, tur } = hamDersler.find((d: any) => d.kod === kod)
            return { ders: { kod, ad, akts, tur } }
          }),
        },
      ]
    : [],
}))

const dbOneri = {
  id: 5,
  durum: 'DUZENLENDI',
  model_adi: 'test-model',
  prompt_surumu: 'prompt_v1',
  donem: { kod: '2027-BAHAR' },
  detaylar: [
    {
      id: 1,
      onerilen_kod: 'MAT102',
      kural_durumu: 'UYGUN',
      kullanici_karari: 'KABUL',
      ders: { ad: 'Matematik II', akts: 6 },
    },
    {
      id: 2,
      onerilen_kod: 'BIL999',
      kural_durumu: 'ENGEL',
      kullanici_karari: 'RET',
      ders: null,
    },
  ],
}

const al = (yol: string) => request(createApp()).get(`/api/danismanlar${yol}`)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})
beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('PLANLAMA_DONEMI', '2027-BAHAR')
  dersFindMany.mockResolvedValue(dbDersleri)
  donemFindMany.mockResolvedValue(
    oku('donemler.json').map((d: any, i: number) => ({ kod: d.kod, tip: d.ad, sira: i + 1 })),
  )
  danismanFindUnique.mockImplementation(async ({ where }: any) =>
    danismanlar[where.id - 1] ? { id: where.id, takma_ad: danismanlar[where.id - 1].takma_ad } : null,
  )
  ogrenciFindMany.mockImplementation(async ({ where }: any) =>
    dbOgrencileri.filter((o: any) => o.danisman_id === where.danisman_id),
  )
  const tekOgrenci = async ({ where }: any) =>
    dbOgrencileri.find((o: any) => o.id === where.id) ?? null
  ogrenciFindUnique.mockImplementation(tekOgrenci)
  ogrenciFindUniqueOrThrow.mockImplementation(tekOgrenci)
  aiOneriFindMany.mockResolvedValue([dbOneri])
})

describe('GET /api/danismanlar/:id/ogrenciler (FR-10.1, FR-10.3)', () => {
  it('AC-11: DAN-001 yalnızca OGR-001, OGR-002 ve OGR-005 kayıtlarını görür, ENGEL olan üsttedir', async () => {
    const res = await al(`/${danismanId('DAN-001')}/ogrenciler`)
    expect(res.status).toBe(200)
    expect(res.body.ogrenciler.map((o: any) => o.id)).toEqual([2, 1, 5])
    expect(res.body.ogrenciler[0]).toEqual({
      id: 2,
      takma_ad: 'ogr_bora',
      sinif: 2,
      gno: 1.28,
      aktif_plan: { id: 101, donem_kodu: '2027-BAHAR', durum: 'TASLAK' },
      engel_sayisi: 1,
    })
    expect(res.body.ogrenciler[1]).toMatchObject({ gno: 3.6, engel_sayisi: 0 })
    expect(res.body.ogrenciler[2]).toMatchObject({ aktif_plan: null, engel_sayisi: null })
  })

  it('GNO değerleri veri setindeki beklenen hesaplarla aynıdır', async () => {
    const yanitlar = await Promise.all([al('/1/ogrenciler'), al('/2/ogrenciler')])
    const gnolar = yanitlar.flatMap((r) => r.body.ogrenciler).map((o: any) => [o.id, o.gno])
    expect(gnolar).toHaveLength(ogrenciler.length)
    for (const [id, gno] of gnolar) {
      expect(gno).toBe(ogrenciler[id - 1]._beklenen_hesaplar.gno)
    }
  })

  it('yalnızca UYARI içeren plan ENGEL sayısına katılmaz', async () => {
    const liste = await al('/2/ogrenciler')
    expect(liste.body.ogrenciler.find((o: any) => o.id === 3).engel_sayisi).toBe(0)
    const detay = await al('/2/ogrenciler/3')
    expect(detay.body.aktif_plan.kontrol.ihlaller).toContainEqual(
      expect.objectContaining({ kural: 'KR-03', seviye: 'UYARI' }),
    )
  })

  it('olmayan danışman 404, geçersiz id 400 döner', async () => {
    expect((await al('/99/ogrenciler')).status).toBe(404)
    expect((await al('/abc/ogrenciler')).status).toBe(400)
  })
})

describe('GET /api/danismanlar/:id/ogrenciler/:ogrenciId (FR-10.2)', () => {
  it('plan, kural sonuçları ve öneri geçmişini öğrenci kararıyla döner', async () => {
    const res = await al('/1/ogrenciler/2')
    expect(res.status).toBe(200)
    expect(res.body.aktif_plan.dersler).toHaveLength(5)
    expect(res.body.aktif_plan.kontrol).toMatchObject({ toplam_akts: 25, max_akts: 24 })
    expect(res.body.oneriler[0]).toMatchObject({
      durum: 'DUZENLENDI',
      donem_kodu: '2027-BAHAR',
      detaylar: [
        { onerilen_kod: 'MAT102', ders_adi: 'Matematik II', kullanici_karari: 'KABUL' },
        { onerilen_kod: 'BIL999', ders_adi: null, akts: null, kullanici_karari: 'RET' },
      ],
    })
  })

  it('AC-11: atanmamış öğrenci 403 döner ve verisi okunmaz', async () => {
    const res = await al('/1/ogrenciler/3')
    expect(res.status).toBe(403)
    expect(res.body).toEqual({ error: 'Bu öğrenci size atanmamış.' })
    expect(ogrenciFindUniqueOrThrow).not.toHaveBeenCalled()
    expect(aiOneriFindMany).not.toHaveBeenCalled()
  })

  it('olmayan öğrenci 404, geçersiz id 400 döner', async () => {
    expect((await al('/1/ogrenciler/999')).status).toBe(404)
    expect((await al('/1/ogrenciler/0')).status).toBe(400)
  })

  it('DB hatası 500 döner ve ayrıntı sızdırmaz', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    ogrenciFindUnique.mockRejectedValue(new Error('gizli bağlantı ayrıntısı'))
    const res = await al('/1/ogrenciler/2')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Sunucu hatası' })
  })
})

describe('aktif plan seçimi (ER-S3)', () => {
  const guzTaslagi = {
    id: 900,
    durum: 'TASLAK',
    guncelleme_zamani: new Date('2026-12-28T11:00:00Z'),
    donem: { kod: '2027-GUZ', sira: 9 },
    detaylar: [],
  }
  beforeEach(() => {
    const bora = dbOgrencileri[1]
    ogrenciFindMany.mockResolvedValue([
      { ...bora, donem_planlari: [guzTaslagi, ...bora.donem_planlari] },
    ])
  })
  const boraPlani = async () => (await al('/1/ogrenciler')).body.ogrenciler[0].aktif_plan

  it('ileri dönem taslağı planlama dönemindeki planı gizlemez', async () => {
    expect(await boraPlani()).toMatchObject({ id: 101, donem_kodu: '2027-BAHAR' })
  })

  it('planlama dönemi tanımsızsa en yeni dönemin planı seçilir', async () => {
    vi.stubEnv('PLANLAMA_DONEMI', '')
    expect(await boraPlani()).toMatchObject({ id: 900, donem_kodu: '2027-GUZ' })
  })

  it('bilinmeyen planlama dönemi sessizce "plan yok" sayılmaz', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('PLANLAMA_DONEMI', '2099-GUZ')
    expect((await al('/1/ogrenciler')).status).toBe(500)
  })
})

describe('danışman uçları salt-okunurdur', () => {
  it.each(['post', 'put', 'patch', 'delete'] as const)('%s isteği kabul edilmez', async (yontem) => {
    const uygulama = request(createApp())
    expect((await uygulama[yontem]('/api/danismanlar/1/ogrenciler/2')).status).toBe(404)
  })
})
