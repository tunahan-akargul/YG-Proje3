import { beforeEach, describe, expect, it, vi } from 'vitest'
import bcrypt from 'bcryptjs'
import request from 'supertest'

vi.unmock('../auth/oturum.js')

const PAROLA = 'sentetik-test-parolasi'
const parola_hash = bcrypt.hashSync(PAROLA, 4)
const hesap = (id: number, kullanici_adi: string, rol: string, ogrenci?: number, danisman?: number) => ({
  id,
  kullanici_adi,
  rol,
  parola_hash,
  ogrenci: ogrenci ? { id: ogrenci } : null,
  danisman: danisman ? { id: danisman } : null,
})
const hesaplar = [
  hesap(1, 'ogr_bir', 'OGRENCI', 11),
  hesap(2, 'ogr_iki', 'OGRENCI', 12),
  hesap(3, 'dan_bir', 'DANISMAN', undefined, 21),
  hesap(4, 'yonetici', 'YONETICI'),
]
// 11 numaralı öğrenci 21'e, 12 numaralı öğrenci 22'ye atanmış.
const atamalar: Record<number, number> = { 11: 21, 12: 22 }

const ogrenciFindMany = vi.fn()
const ogrenciUpdate = vi.fn()
const danismanFindMany = vi.fn()
vi.mock('../db.js', () => ({
  prisma: {
    kullanici: {
      findUnique: vi.fn(async ({ where, select }: any) => {
        const h: any = hesaplar.find((x) => x.id === where.id || x.kullanici_adi === where.kullanici_adi)
        return h ? Object.fromEntries(Object.keys(select).map((a) => [a, h[a]])) : null
      }),
    },
    ogrenci: {
      findUnique: vi.fn(async ({ where }: any) =>
        atamalar[where.id] ? { id: where.id, danisman_id: atamalar[where.id], ders_kayitlari: [] } : null,
      ),
      findMany: ogrenciFindMany,
      update: ogrenciUpdate,
    },
    danisman: {
      findMany: danismanFindMany,
      findUnique: vi.fn(async ({ where }: any) => ({ id: where.id, takma_ad: 'dan_bir' })),
    },
    ders: { findMany: vi.fn(async () => []) },
    dersKaydi: { findMany: vi.fn(async () => []) },
    donem: { findMany: vi.fn(async () => [{ id: 1, kod: '2027-BAHAR', tip: 'BAHAR', sira: 1 }]) },
    donemPlani: { findUnique: vi.fn(async () => null) },
    aiOneri: {
      findMany: vi.fn(async () => []),
      // Öneri 91 → öğrenci 11, öneri 92 → öğrenci 12
      findUnique: vi.fn(async ({ where }: any) => ({
        ogrenci_id: where.id - 80,
        donem_id: 1,
        durum: 'RET',
        detaylar: [],
      })),
    },
  },
}))

const { createApp } = await import('../app.js')
const { belirtecCoz, belirtecOlustur, OTURUM_SURESI_MS } = await import('../auth/oturum.js')
const app = createApp()

const giris = (kullanici_adi: string, parola = PAROLA) =>
  request(app).post('/api/auth/giris').send({ kullanici_adi, parola })
async function oturum(ad: string) {
  const ajan = request.agent(app)
  expect((await ajan.post('/api/auth/giris').send({ kullanici_adi: ad, parola: PAROLA })).status).toBe(200)
  return ajan
}
const plan = (ogrenci_id: number) => ({ ogrenci_id, donem_kodu: '2027-BAHAR', ders_kodlari: [] })

beforeEach(() => {
  ogrenciFindMany.mockReset().mockResolvedValue([])
  danismanFindMany.mockReset().mockResolvedValue([])
  ogrenciUpdate.mockReset().mockResolvedValue({ id: 11 })
  vi.stubEnv('AI_PROVIDER', '')
})

describe('giriş ve oturum (FR-11.1)', () => {
  it('doğru parolayla httpOnly çerez verir, parola özetini döndürmez', async () => {
    const res = await giris('ogr_bir')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id: 1, kullanici_adi: 'ogr_bir', rol: 'OGRENCI', ogrenci_id: 11, danisman_id: null })
    expect(res.headers['set-cookie']![0]).toMatch(/HttpOnly.*SameSite=Strict/)
    expect(res.text).not.toContain(parola_hash)
  })

  it('yanlış parola ve olmayan kullanıcı aynı yanıtı alır', async () => {
    const yanlis = await giris('ogr_bir', 'yanlis')
    const olmayan = await giris('yok')
    expect([yanlis.status, olmayan.status]).toEqual([401, 401])
    expect(yanlis.body).toEqual(olmayan.body)
    expect(yanlis.headers['set-cookie']).toBeUndefined()
    expect((await request(app).post('/api/auth/giris').send({})).status).toBe(400)
  })

  it('çıkıştan sonra oturum kapanır', async () => {
    const ajan = await oturum('ogr_bir')
    expect((await ajan.get('/api/auth/ben')).body.ogrenci_id).toBe(11)
    expect((await ajan.post('/api/auth/cikis')).status).toBe(204)
    expect((await ajan.get('/api/auth/ben')).status).toBe(401)
  })

  it('değiştirilmiş veya süresi dolmuş belirteci reddeder', () => {
    const b = belirtecOlustur(1)
    expect(belirtecCoz(b)).toBe(1)
    expect(belirtecCoz(b.replace(/^1\./, '4.'))).toBeNull()
    expect(belirtecCoz(b, Date.now() + OTURUM_SURESI_MS + 1000)).toBeNull()
    expect(belirtecCoz('bozuk')).toBeNull()
  })
})

describe('oturumsuz erişim (AC-12)', () => {
  it.each([
    ['get', '/api/ogrenciler'],
    ['get', '/api/ogrenciler/11/gecmis'],
    ['get', '/api/ogrenciler/11/kayitlar'],
    ['get', '/api/planlar/katalog'],
    ['put', '/api/planlar'],
    ['post', '/api/oneriler'],
    ['delete', '/api/dersler/1'],
    ['get', '/api/danismanlar'],
    ['get', '/api/ileride-eklenecek-uc'],
  ] as const)('%s %s → 401', async (yontem, yol) => {
    expect((await request(app)[yontem](yol)).status).toBe(401)
  })

  it('sağlık ucu açıktır', async () => {
    expect((await request(app).get('/api/health')).status).not.toBe(401)
  })
})

describe('öğrenci yalnızca kendi verisine erişir (AC-12)', () => {
  it('kendi kaynakları açık, başkasınınki 403', async () => {
    const ajan = await oturum('ogr_bir')
    expect((await ajan.get('/api/ogrenciler/11')).status).toBe(200)
    expect((await ajan.get('/api/planlar?ogrenci_id=11&donem_kodu=2027-BAHAR')).status).toBe(200)
    for (const yol of [
      '/api/ogrenciler/12',
      '/api/ogrenciler/12/gecmis',
      '/api/ogrenciler/12/kayitlar',
      '/api/planlar?ogrenci_id=12&donem_kodu=2027-BAHAR',
    ])
      expect((await ajan.get(yol)).status, yol).toBe(403)
    expect((await ajan.put('/api/ogrenciler/12').send({ sinif: 2 })).status).toBe(403)
    expect((await ajan.put('/api/planlar').send(plan(12))).status).toBe(403)
    expect((await ajan.post('/api/planlar/dogrula').send(plan(12))).status).toBe(403)
    expect((await ajan.post('/api/oneriler').send(plan(12))).status).toBe(403)
    expect((await ajan.post('/api/oneriler').send(plan(11))).body.hata_kodu).toBe('AI_KAPALI')
    expect((await ajan.get('/api/ogrenciler/11/oneriler')).status).toBe(200)
    expect((await ajan.get('/api/ogrenciler/12/oneriler')).status).toBe(403)
    expect((await ajan.patch('/api/oneriler/91/karar').send({ durum: 'RET' })).status).toBe(409)
    expect((await ajan.patch('/api/oneriler/92/karar').send({ durum: 'RET' })).status).toBe(403)
    // Başka öğrencinin önerisi plana kaynak gösterilemez
    expect((await ajan.put('/api/planlar').send({ ...plan(11), kaynak_oneri_id: 92 })).status).toBe(400)
  })

  it('listede yalnızca kendisi sorgulanır', async () => {
    await (await oturum('ogr_bir')).get('/api/ogrenciler')
    expect(ogrenciFindMany.mock.calls[0]![0].where).toEqual({ id: 11 })
  })

  it('profilini değiştirir ama danışmanını, notunu, kataloğu ve hesabı değiştiremez', async () => {
    const ajan = await oturum('ogr_bir')
    expect((await ajan.put('/api/ogrenciler/11').send({ sinif: 2 })).status).toBe(200)
    expect((await ajan.put('/api/ogrenciler/11').send({ danisman_id: 22 })).status).toBe(403)
    expect((await ajan.put('/api/ogrenciler/11/kayitlar/1').send({ harf_notu: 'AA' })).status).toBe(403)
    expect((await ajan.post('/api/ogrenciler/11/kayitlar').send({})).status).toBe(403)
    expect((await ajan.delete('/api/ogrenciler/11')).status).toBe(403)
    expect((await ajan.post('/api/ogrenciler').send({})).status).toBe(403)
    expect((await ajan.post('/api/dersler').send({})).status).toBe(403)
    expect((await ajan.delete('/api/donemler/1')).status).toBe(403)
    expect((await ajan.get('/api/danismanlar/21/ogrenciler')).status).toBe(403)
    expect(ogrenciUpdate).toHaveBeenCalledTimes(1)
  })
})

describe('danışman yalnızca atanmış öğrencilerini okur (AC-11, AC-12)', () => {
  it('atanmış öğrenciyi okur, değiştiremez; atanmamış ve olmayan 403', async () => {
    const ajan = await oturum('dan_bir')
    expect((await ajan.get('/api/ogrenciler/11')).status).toBe(200)
    expect((await ajan.get('/api/ogrenciler/12')).status).toBe(403)
    expect((await ajan.get('/api/ogrenciler/999')).status).toBe(403)
    expect((await ajan.put('/api/ogrenciler/11').send({ sinif: 2 })).status).toBe(403)
    expect((await ajan.put('/api/planlar').send(plan(11))).status).toBe(403)
    expect((await ajan.post('/api/oneriler').send(plan(11))).status).toBe(403)
    await ajan.get('/api/ogrenciler')
    expect(ogrenciFindMany.mock.calls[0]![0].where).toEqual({ danisman_id: 21 })
  })

  it('başka danışmanın uçlarına erişemez', async () => {
    const ajan = await oturum('dan_bir')
    expect((await ajan.get('/api/danismanlar/22/ogrenciler')).status).toBe(403)
    expect((await ajan.get('/api/danismanlar/21/ogrenciler')).status).toBe(200)
  })

  it('danışman listesinde yalnızca kendisi sorgulanır, yönetici hepsini görür', async () => {
    expect((await (await oturum('dan_bir')).get('/api/danismanlar')).status).toBe(200)
    expect((await (await oturum('yonetici')).get('/api/danismanlar')).status).toBe(200)
    expect(danismanFindMany.mock.calls.map(([s]) => s.where)).toEqual([{ id: 21 }, {}])
  })
})

it('yönetici tüm öğrencileri görür', async () => {
  const ajan = await oturum('yonetici')
  expect((await ajan.get('/api/ogrenciler/12')).status).toBe(200)
  await ajan.get('/api/ogrenciler')
  expect(ogrenciFindMany.mock.calls[0]![0].where).toEqual({})
})
