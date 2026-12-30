// P3-19 (#40): kritik iş akışları ve kabul kriterleri, gerçek PostgreSQL üzerinde uçtan uca.
// Birim testlerinden farkı: veri tabanı, oturum çerezi, yetki ve kural motoru TAKLİT EDİLMEZ.
// Tek taklit Gemini'nin HTTP yanıtıdır; gerçek modelin öneri kalitesi burada ölçülmez (bkz. #36).
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createApp } from '../app.js'
import { prisma } from '../db.js'
import { E2E_PAROLA } from './veriTabani.js'

const DONEM = '2027-BAHAR'
const veri = path.resolve(import.meta.dirname, '../../../docs/analiz/veri')
const oku = (dosya: string) => JSON.parse(readFileSync(path.join(veri, dosya), 'utf8'))

interface OrnekOgrenci {
  id: string
  takma_ad: string
  _beklenen_hesaplar: { gno: number | null; tamamlanan_akts: number; max_akts: number }
}
const ornekOgrenciler: OrnekOgrenci[] = oku('ogrenciler.json').ogrenciler

const app = createApp()

/** Gerçek giriş ucundan oturum açar; çerez sonraki isteklerde kendiliğinden taşınır. */
async function girisYap(kullanici_adi: string) {
  const istemci = request.agent(app)
  const res = await istemci.post('/api/auth/giris').send({ kullanici_adi, parola: E2E_PAROLA })
  expect(res.status, `${kullanici_adi} girişi`).toBe(200)
  return { istemci, id: (res.body.ogrenci_id ?? res.body.danisman_id) as number }
}
type Oturum = Awaited<ReturnType<typeof girisYap>>

const planOku = ({ istemci, id }: Oturum) =>
  istemci.get('/api/planlar').query({ ogrenci_id: id, donem_kodu: DONEM })
const planYaz = ({ istemci, id }: Oturum, ders_kodlari: string[], ek: object = {}) =>
  istemci.put('/api/planlar').send({ ogrenci_id: id, donem_kodu: DONEM, ders_kodlari, ...ek })
const oneriIste = ({ istemci, id }: Oturum) =>
  istemci.post('/api/oneriler').send({ ogrenci_id: id, donem_kodu: DONEM })
const gecmisOku = ({ istemci, id }: Oturum) => istemci.get(`/api/ogrenciler/${id}/oneriler`)

const fetchTaklidi = vi.fn<typeof fetch>()
const geminiYaniti = (metin: string) =>
  Response.json({
    model: 'taklit-model',
    steps: [{ type: 'model_output', content: [{ type: 'text', text: metin }] }],
  })
const aiOnersin = (...kodlar: string[]) =>
  fetchTaklidi.mockImplementation(async () =>
    geminiYaniti(
      JSON.stringify({
        oneriler: kodlar.map((ders_kodu, i) => ({
          ders_kodu,
          oncelik: i + 1,
          gerekce: 'Bu ders akademik hedefinizle doğrudan ilişkilidir.',
          kullanilan_girdiler: ['hedef'],
        })),
        genel_gerekce: 'Hedefinize uygun dersler önerildi.',
        belirsizlik: 'DUSUK',
      }),
    ),
  )

async function kayitlariTemizle() {
  await prisma.donemPlaniDetay.deleteMany()
  await prisma.donemPlani.deleteMany()
  await prisma.aiOneriDetay.deleteMany()
  await prisma.aiOneri.deleteMany()
}

let ada: Oturum // OGR-001, danışmanı dan_aksoy
let bora: Oturum // OGR-002
let cem: Oturum // OGR-003, danışmanı dan_bilgin
let aksoy: Oturum

beforeAll(async () => {
  ada = await girisYap('ogr_ada')
  bora = await girisYap('ogr_bora')
  cem = await girisYap('ogr_cem')
  aksoy = await girisYap('dan_aksoy')
})
beforeEach(async () => {
  await kayitlariTemizle()
  fetchTaklidi.mockReset()
  vi.stubGlobal('fetch', fetchTaklidi)
  for (const y of ['info', 'warn'] as const) vi.spyOn(console, y).mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
afterAll(async () => {
  await kayitlariTemizle()
  await prisma.$disconnect()
})

describe('kritik akış', () => {
  it('profil → geçmiş → plan → AI önerisi → kabul → kayıt → danışman görünümü', async () => {
    // Profil
    const eski = (await ada.istemci.get(`/api/ogrenciler/${ada.id}`)).body
    const hedef = 'Yapay zekâ alanında uzmanlaşıp araştırma yapmak'
    try {
      const profil = await ada.istemci.put(`/api/ogrenciler/${ada.id}`).send({ hedef })
      expect(profil.status).toBe(200)
      expect((await ada.istemci.get(`/api/ogrenciler/${ada.id}`)).body.hedef).toBe(hedef)

      // Akademik geçmiş
      const gecmis = await ada.istemci.get(`/api/ogrenciler/${ada.id}/gecmis`)
      expect(gecmis.body.ozet).toMatchObject({ gno: 3.6, tamamlanan_akts: 109, max_akts: 35 })

      // Manuel plan
      expect((await planYaz(ada, ['BIL302'])).status).toBe(200)

      // AI önerisi: güncel hedef gider, kayıt oluşur
      aiOnersin('BIL304', 'BIL308')
      const oneri = await oneriIste(ada)
      expect(oneri.status).toBe(200)
      expect(oneri.body).toMatchObject({ durum: 'BEKLIYOR', tumunu_kabul_edilebilir: true })
      expect(String(fetchTaklidi.mock.calls[0]![1]!.body)).toContain(hedef)

      // Kabul
      const karar = await ada.istemci
        .patch(`/api/oneriler/${oneri.body.id}/karar`)
        .send({ durum: 'KABUL' })
      expect(karar.status).toBe(200)

      // Kabul edilen dersler plana eklenir ve plan kesinleştirilir
      const kayit = await planYaz(ada, ['BIL302', 'BIL304', 'BIL308'], {
        durum: 'KESINLESTIRILDI',
        kaynak_oneri_id: oneri.body.id,
      })
      expect(kayit.status).toBe(200)
      expect((await planOku(ada)).body.plan).toMatchObject({
        durum: 'KESINLESTIRILDI',
        kaynak_oneri_id: oneri.body.id, // FR-04.4
        ders_kodlari: ['BIL302', 'BIL304', 'BIL308'],
      })

      // Danışman aynı planı ve kararı görür
      const detay = await aksoy.istemci.get(
        `/api/danismanlar/${aksoy.id}/ogrenciler/${ada.id}`,
      )
      expect(detay.status).toBe(200)
      expect(detay.body.aktif_plan).toMatchObject({ durum: 'KESINLESTIRILDI', donem_kodu: DONEM })
      expect(detay.body.aktif_plan.dersler.map((d: { kod: string }) => d.kod)).toEqual([
        'BIL302',
        'BIL304',
        'BIL308',
      ])
      expect(detay.body.oneriler[0]).toMatchObject({ id: oneri.body.id, durum: 'KABUL' })
    } finally {
      await ada.istemci.put(`/api/ogrenciler/${ada.id}`).send({ hedef: eski.hedef })
    }
  })
})

describe('A. temel veri ve plan', () => {
  it('AC-01: kaydedilen plan yeni oturumda da aynıdır', async () => {
    await planYaz(cem, ['BIL102'])
    const yeniOturum = await girisYap('ogr_cem')
    expect((await planOku(yeniOturum)).body.plan).toMatchObject({
      durum: 'TASLAK',
      ders_kodlari: ['BIL102'],
    })
  })

  it('FR-04.3: aynı dönem için ikinci kayıt yeni plan açmaz, mevcut planı günceller', async () => {
    const ilk = await planYaz(ada, ['BIL302'])
    const ikinci = await planYaz(ada, ['BIL304'])
    expect(ikinci.body.id).toBe(ilk.body.id)
    expect(await prisma.donemPlani.count({ where: { ogrenci_id: ada.id } })).toBe(1)
  })

  it('AC-08: seed 9 dönem, 31 ders, 2 danışman, 6 öğrenci ve 78 ders kaydı yükler', async () => {
    expect(
      await Promise.all([
        prisma.donem.count(),
        prisma.ders.count(),
        prisma.danisman.count(),
        prisma.ogrenci.count(),
        prisma.dersKaydi.count(),
      ]),
    ).toEqual([9, 31, 2, 6, 78])
  })

  it('AC-16: hedef sınırları sunucuda uygulanır; GNO istekle değiştirilemez', async () => {
    const yol = `/api/ogrenciler/${ada.id}`
    for (const hedef of ['x'.repeat(9), 'x'.repeat(501)]) {
      expect((await ada.istemci.put(yol).send({ hedef })).status).toBe(400)
    }
    await ada.istemci.put(yol).send({ sinif: 3, gno: 4, tamamlanan_akts: 240 })
    expect((await ada.istemci.get(`${yol}/gecmis`)).body.ozet.gno).toBe(3.6)
  })

  it.each(ornekOgrenciler)(
    'AC-16, AC-18: $id özeti veri setindeki beklenen hesapla aynıdır',
    async ({ takma_ad, _beklenen_hesaplar }) => {
      const o = await girisYap(takma_ad)
      const { body } = await o.istemci.get(`/api/ogrenciler/${o.id}/gecmis`)
      expect(body.ozet).toMatchObject(_beklenen_hesaplar)
    },
  )

  it('AC-18: tekrar alınan FIZ101 için son not (DC) geçerlidir', async () => {
    const { body } = await bora.istemci.get(`/api/ogrenciler/${bora.id}/gecmis`)
    const satirlar = body.donemler
      .flatMap((d: { dersler: object[] }) => d.dersler)
      .filter((d: { ders_kodu: string }) => d.ders_kodu === 'FIZ101')
    expect(satirlar.map((s: { harf_notu: string }) => s.harf_notu)).toEqual(['FF', 'DC'])
    for (const s of satirlar) {
      expect(s).toMatchObject({ gecerli_not: 'DC', gecerli_durum: 'GECTI' })
    }
  })

  it('AC-17: veri tabanı kısıtları geçersiz ders kaydını API atlansa da reddeder', async () => {
    const ders = {
      ad: 'Deneme',
      akts: 5,
      sinif: 1,
      acilma_donemi: 'GUZ' as const,
      tur: 'SECMELI' as const,
      etiketler: [],
    }
    await expect(prisma.ders.create({ data: { ...ders, kod: 'BIL101' } })).rejects.toThrow()
    await expect(prisma.ders.create({ data: { ...ders, kod: 'TST101', akts: 16 } })).rejects.toThrow()
    const { id } = await prisma.ders.findUniqueOrThrow({ where: { kod: 'BIL101' } })
    await expect(
      prisma.dersOnkosul.create({ data: { ders_id: id, onkosul_ders_id: id } }),
    ).rejects.toThrow()
    await expect(prisma.ders.delete({ where: { id } })).rejects.toThrow()
  })
})

describe('B. kural motoru (AI yok)', () => {
  interface Ihlal {
    kural: string
    seviye: string
    ders?: string
    eksik_onkosullar?: string[]
  }
  interface Vaka {
    id: string
    aciklama: string
    ogrenci_id: string
    donem: string
    plan: string[]
    beklenen: { kesinlestirilebilir: boolean; ihlaller: Ihlal[] }
  }
  const anahtar = (i: Ihlal) =>
    JSON.stringify([i.kural, i.seviye, i.ders ?? null, i.eksik_onkosullar ?? null])

  // AC-02 (RT-04, RT-08), AC-03 (RT-05), AC-09 (RT-02, RT-10), AC-10 (RT-07, RT-12)
  it.each(oku('kural_test_vakalari.json') as Vaka[])('$id: $aciklama', async (vaka) => {
    const o = await girisYap(ornekOgrenciler.find((x) => x.id === vaka.ogrenci_id)!.takma_ad)
    const govde = { ogrenci_id: o.id, donem_kodu: vaka.donem, ders_kodlari: vaka.plan }

    const { ihlaller, ...beklenen } = vaka.beklenen
    const sonuc = await o.istemci.post('/api/planlar/dogrula').send(govde)
    expect(sonuc.body).toMatchObject(beklenen)
    expect(sonuc.body.ihlaller.map(anahtar).sort()).toEqual(ihlaller.map(anahtar).sort())

    // FR-04.2, FR-05.4: arayüz atlansa da ENGEL içeren plan kesinleştirilemez.
    const kesin = await o.istemci.put('/api/planlar').send({ ...govde, durum: 'KESINLESTIRILDI' })
    expect(kesin.status).toBe(beklenen.kesinlestirilebilir ? 200 : 422)
    expect(fetchTaklidi).not.toHaveBeenCalled()
  })
})

describe('C. AI önerisi (yanıt taklit)', () => {
  it('AC-04, AC-13, AC-15: gerekçeli öneri tavsiye etiketiyle döner, kimlik gönderilmez', async () => {
    aiOnersin('BIL304')
    const { body } = await oneriIste(ada)
    expect(body.tavsiye_etiketi).toContain('resmî akademik danışmanlık kararı yerine geçmez')
    expect(body.detaylar[0]).toMatchObject({ onerilen_kod: 'BIL304', kural_durumu: 'UYGUN' })
    expect(body.detaylar[0].gerekce).not.toBe('')
    expect(body.detaylar[0].kullanilan_girdiler).toEqual(['hedef'])

    const giden = String(fetchTaklidi.mock.calls[0]![1]!.body)
    for (const yasak of ['ogr_ada', 'dan_aksoy', 'ogrenci_id', 'harf_notu', 'gno', '3.6']) {
      expect(giden).not.toContain(yasak)
    }
  })

  it('AC-05: kural dışı öneri kaydedilir ama kabul edilemez', async () => {
    aiOnersin('BIL304', 'BIL401')
    const { body } = await oneriIste(ada)
    expect(body.detaylar[1]).toMatchObject({ onerilen_kod: 'BIL401', kural_durumu: 'ENGEL' })
    const karar = await ada.istemci.patch(`/api/oneriler/${body.id}/karar`).send({
      durum: 'DUZENLENDI',
      ogeler: [{ onerilen_kod: 'BIL401', kullanici_karari: 'KABUL' }],
    })
    expect(karar.status).toBe(422)
    expect((await gecmisOku(ada)).body[0].durum).toBe('BEKLIYOR')
  })

  it('AC-06: AI kesintisinde güvenli mesaj döner, manuel plan kaydedilir', async () => {
    fetchTaklidi.mockRejectedValue(new TypeError('fetch failed'))
    const kesinti = await oneriIste(ada)
    expect(kesinti.status).toBe(503)
    expect(kesinti.body.error).toContain('manuel')
    expect((await gecmisOku(ada)).body[0]).toMatchObject({ durum: 'HATA', hata_kodu: 'AG_HATASI' })

    vi.stubEnv('AI_API_KEY', '')
    expect((await oneriIste(ada)).body.hata_kodu).toBe('AI_KAPALI')
    expect((await planYaz(ada, ['BIL302'], { durum: 'KESINLESTIRILDI' })).status).toBe(200)
  })

  it.each([
    ['KABUL', undefined, ['KABUL', 'KABUL']],
    ['RET', undefined, ['RET', 'RET']],
    ['DUZENLENDI', 'BIL308', ['RET', 'KABUL']],
  ])('AC-07: %s kararı veri tabanından geri okunur', async (durum, secilen, beklenen) => {
    aiOnersin('BIL304', 'BIL308')
    const { body } = await oneriIste(ada)
    const ogeler = secilen ? [{ onerilen_kod: secilen, kullanici_karari: 'KABUL' }] : []
    await ada.istemci.patch(`/api/oneriler/${body.id}/karar`).send({ durum, ogeler })

    const [kayit] = (await gecmisOku(await girisYap('ogr_ada'))).body
    expect(kayit).toMatchObject({ id: body.id, durum, model_surumu: 'taklit-model' })
    expect(kayit.karar_zamani).not.toBeNull()
    expect(kayit.detaylar.map((d: { kullanici_karari: string }) => d.kullanici_karari)).toEqual(
      beklenen,
    )
  })

  it('AC-14: şema dışı yanıt gösterilmez ve kaydedilmez', async () => {
    fetchTaklidi.mockImplementation(async () => geminiYaniti('HAM-AI-METNI'))
    const res = await oneriIste(ada)
    expect(res.status).toBe(502)
    const kayitlar = JSON.stringify((await gecmisOku(ada)).body)
    expect(res.text + kayitlar).not.toContain('HAM-AI-METNI')
    expect(kayitlar).toContain('SEMA')
  })

  it('FR-09.4: günün 21. AI isteği reddedilir', async () => {
    const { id: donem_id } = await prisma.donem.findUniqueOrThrow({ where: { kod: DONEM } })
    await prisma.aiOneri.createMany({
      data: Array.from({ length: 19 }, () => ({
        ogrenci_id: ada.id,
        donem_id,
        durum: 'RET' as const,
        girdi_ozeti: {},
        model_adi: 'taklit',
        model_surumu: 'taklit',
        prompt_surumu: 'prompt_v1',
      })),
    })
    aiOnersin('BIL304')
    expect((await oneriIste(ada)).status).toBe(200)
    const res = await oneriIste(ada)
    expect(res.status).toBe(429)
    expect(res.body.hata_kodu).toBe('GUNLUK_SINIR')
  })
})

describe('D. danışman ve erişim', () => {
  it('AC-11: danışman yalnızca atanmış öğrencilerini görür ve hiçbir şeyi değiştiremez', async () => {
    const { body } = await aksoy.istemci.get(`/api/danismanlar/${aksoy.id}/ogrenciler`)
    expect(body.ogrenciler.map((o: { takma_ad: string }) => o.takma_ad).sort()).toEqual([
      'ogr_ada',
      'ogr_bora',
      'ogr_ece',
    ])
    const atanmamis = await aksoy.istemci.get(
      `/api/danismanlar/${aksoy.id}/ogrenciler/${cem.id}`,
    )
    expect(atanmamis.status).toBe(403)

    const adaOlarak = { istemci: aksoy.istemci, id: ada.id }
    expect((await planOku(adaOlarak)).status).toBe(200)
    expect((await planYaz(adaOlarak, ['BIL302'])).status).toBe(403)
    expect((await oneriIste(adaOlarak)).status).toBe(403)
  })

  it('AC-12: oturumsuz erişim 401, başka öğrencinin verisi 403 döner', async () => {
    const cemOlarakAda = { istemci: cem.istemci, id: ada.id }
    const anonim = { istemci: request.agent(app), id: ada.id }
    for (const [oturum, durum] of [
      [anonim, 401],
      [cemOlarakAda, 403],
    ] as const) {
      expect((await oturum.istemci.get(`/api/ogrenciler/${ada.id}/gecmis`)).status).toBe(durum)
      expect((await planOku(oturum)).status).toBe(durum)
      expect((await planYaz(oturum, ['BIL302'])).status).toBe(durum)
      expect((await oneriIste(oturum)).status).toBe(durum)
      expect((await gecmisOku(oturum)).status).toBe(durum)
    }
  })
})
