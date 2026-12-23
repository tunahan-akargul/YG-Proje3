import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'

const db = {
  ogrenci: { findUnique: vi.fn() },
  ders: { findUnique: vi.fn() },
  donem: { findUnique: vi.fn() },
  dersKaydi: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
}
vi.mock('../db.js', () => ({ prisma: db }))

const { createApp } = await import('../app.js')
const app = createApp()

const prismaHatasi = (code: string) => Object.assign(new Error(code), { code })
const kayit = {
  id: 7,
  ogrenci_id: 1,
  harf_notu: 'BB',
  ders: { id: 3, kod: 'BIL101', ad: 'Programlamaya Giriş', akts: 6 },
  donem: { id: 1, kod: '2024-GUZ', sira: 1 },
}
const URL = '/api/ogrenciler/1/kayitlar'

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GET /api/ogrenciler/:id/kayitlar', () => {
  it('kayıtları dönem sırası ve ders koduna göre ister', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce({ id: 1 })
    db.dersKaydi.findMany.mockResolvedValueOnce([kayit])
    const res = await request(app).get(URL)
    expect(res.status).toBe(200)
    expect(res.body).toEqual([kayit])
    const cagri = db.dersKaydi.findMany.mock.calls[0][0]
    expect(cagri.where).toEqual({ ogrenci_id: 1 })
    expect(cagri.orderBy).toEqual([{ donem: { sira: 'asc' } }, { ders: { kod: 'asc' } }])
  })

  it('olmayan öğrenci için 404, geçersiz id için 400 döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).get('/api/ogrenciler/99/kayitlar')).status).toBe(404)
    expect((await request(app).get('/api/ogrenciler/abc/kayitlar')).status).toBe(400)
  })
})

describe('POST /api/ogrenciler/:id/kayitlar', () => {
  const govde = { ders_id: 3, donem_id: 1, harf_notu: 'BB' }

  it('kaydı oluşturur (201); öğrenci id yoldan alınır, gövdeden alınmaz', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce({ id: 1 })
    db.ders.findUnique.mockResolvedValueOnce({ id: 3 })
    db.donem.findUnique.mockResolvedValueOnce({ id: 1 })
    db.dersKaydi.create.mockResolvedValueOnce(kayit)
    const res = await request(app).post(URL).send({ ...govde, ogrenci_id: 55 })
    expect(res.status).toBe(201)
    expect(db.dersKaydi.create.mock.calls[0][0].data).toEqual({ ogrenci_id: 1, ...govde })
  })

  it.each([
    ['geçersiz harf notu', { ...govde, harf_notu: 'AB' }],
    ['küçük harf', { ...govde, harf_notu: 'aa' }],
    ['eksik ders', { donem_id: 1, harf_notu: 'AA' }],
    ['ders_id metin', { ...govde, ders_id: '3' }],
  ])('geçersiz veri (%s) için 400 döner', async (_ad, g) => {
    expect((await request(app).post(URL).send(g)).status).toBe(400)
    expect(db.dersKaydi.create).not.toHaveBeenCalled()
  })

  it('olmayan öğrenci 404; olmayan ders veya dönem 400 döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce(null)
    db.ders.findUnique.mockResolvedValueOnce({ id: 3 })
    db.donem.findUnique.mockResolvedValueOnce({ id: 1 })
    expect((await request(app).post(URL).send(govde)).status).toBe(404)

    db.ogrenci.findUnique.mockResolvedValueOnce({ id: 1 })
    db.ders.findUnique.mockResolvedValueOnce(null)
    db.donem.findUnique.mockResolvedValueOnce({ id: 1 })
    expect((await request(app).post(URL).send(govde)).status).toBe(400)

    db.ogrenci.findUnique.mockResolvedValueOnce({ id: 1 })
    db.ders.findUnique.mockResolvedValueOnce({ id: 3 })
    db.donem.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).post(URL).send(govde)).status).toBe(400)
  })

  it('aynı ders aynı dönemde ikinci kez eklenirse 409 döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce({ id: 1 })
    db.ders.findUnique.mockResolvedValueOnce({ id: 3 })
    db.donem.findUnique.mockResolvedValueOnce({ id: 1 })
    db.dersKaydi.create.mockRejectedValueOnce(prismaHatasi('P2002'))
    expect((await request(app).post(URL).send(govde)).status).toBe(409)
  })
})

describe('PUT /api/ogrenciler/:id/kayitlar/:kayitId', () => {
  it('yalnızca harf notunu günceller', async () => {
    db.dersKaydi.findFirst.mockResolvedValueOnce({ id: 7 })
    db.dersKaydi.update.mockResolvedValueOnce({ ...kayit, harf_notu: 'AA' })
    const res = await request(app).put(`${URL}/7`).send({ harf_notu: 'AA', ders_id: 99 })
    expect(res.status).toBe(200)
    expect(db.dersKaydi.update.mock.calls[0][0].data).toEqual({ harf_notu: 'AA' })
  })

  it('başka öğrencinin kaydı için 404, geçersiz not için 400 döner', async () => {
    db.dersKaydi.findFirst.mockResolvedValueOnce(null)
    expect((await request(app).put(`${URL}/7`).send({ harf_notu: 'AA' })).status).toBe(404)
    expect(db.dersKaydi.findFirst.mock.calls[0][0].where).toEqual({ id: 7, ogrenci_id: 1 })
    expect((await request(app).put(`${URL}/7`).send({ harf_notu: 'XX' })).status).toBe(400)
  })
})

describe('DELETE /api/ogrenciler/:id/kayitlar/:kayitId', () => {
  it('kaydı siler (204); öğrenciye ait değilse 404 döner', async () => {
    db.dersKaydi.deleteMany.mockResolvedValueOnce({ count: 1 })
    expect((await request(app).delete(`${URL}/7`)).status).toBe(204)
    expect(db.dersKaydi.deleteMany.mock.calls[0][0].where).toEqual({ id: 7, ogrenci_id: 1 })
    db.dersKaydi.deleteMany.mockResolvedValueOnce({ count: 0 })
    expect((await request(app).delete(`${URL}/8`)).status).toBe(404)
  })
})
