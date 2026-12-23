import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'

const db = {
  ders: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  dersOnkosul: { findMany: vi.fn(), create: vi.fn(), delete: vi.fn() },
}
vi.mock('../db.js', () => ({ prisma: db }))

const { createApp } = await import('../app.js')
const app = createApp()

const prismaHatasi = (code: string) => Object.assign(new Error(code), { code })
const ders = (id: number, kod: string, onkosullar: { id: number; kod: string; ad: string }[] = []) => ({
  id,
  kod,
  ad: `Ders ${kod}`,
  akts: 6,
  sinif: 2,
  acilma_donemi: 'GUZ',
  tur: 'ZORUNLU',
  min_tamamlanan_akts: null,
  etiketler: [],
  onkosullar: onkosullar.map((onkosul) => ({ onkosul })),
})
const gecerli = { kod: 'BIL999', ad: 'Yeni Ders', akts: 5, sinif: 3, acilma_donemi: 'BAHAR', tur: 'SECMELI' }

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GET /api/dersler', () => {
  it('dersleri kod sırasıyla ve ön koşulları düzleştirilmiş döner', async () => {
    db.ders.findMany.mockResolvedValueOnce([
      ders(2, 'BIL102', [
        { id: 9, kod: 'MAT102', ad: 'M' },
        { id: 1, kod: 'BIL101', ad: 'B' },
      ]),
    ])
    const res = await request(app).get('/api/dersler')
    expect(res.status).toBe(200)
    expect(db.ders.findMany.mock.calls[0][0].orderBy).toEqual({ kod: 'asc' })
    expect(res.body[0].onkosullar.map((o: { kod: string }) => o.kod)).toEqual(['BIL101', 'MAT102'])
  })

  it('tek dersi döner; yoksa 404, geçersiz id için 400', async () => {
    db.ders.findUnique.mockResolvedValueOnce(ders(1, 'BIL101'))
    expect((await request(app).get('/api/dersler/1')).body.kod).toBe('BIL101')
    db.ders.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).get('/api/dersler/99')).status).toBe(404)
    expect((await request(app).get('/api/dersler/abc')).status).toBe(400)
  })
})

describe('POST /api/dersler', () => {
  it('geçerli dersi oluşturur (201) ve eksik alanlara varsayılan verir', async () => {
    db.ders.create.mockResolvedValueOnce(ders(40, 'BIL999'))
    const res = await request(app).post('/api/dersler').send(gecerli)
    expect(res.status).toBe(201)
    expect(db.ders.create.mock.calls[0][0].data).toMatchObject({
      kod: 'BIL999',
      min_tamamlanan_akts: null,
      etiketler: [],
    })
  })

  it.each([
    ['kod biçimi', { ...gecerli, kod: 'bil99' }],
    ['akts 0', { ...gecerli, akts: 0 }],
    ['akts 16', { ...gecerli, akts: 16 }],
    ['sınıf 5', { ...gecerli, sinif: 5 }],
    ['ondalıklı akts', { ...gecerli, akts: 5.5 }],
    ['bilinmeyen tür', { ...gecerli, tur: 'ZORUNLU_DEGIL' }],
    ['eksik alan', { kod: 'BIL999' }],
  ])('geçersiz veri (%s) için 400 döner, veri tabanına gitmez', async (_ad, govde) => {
    expect((await request(app).post('/api/dersler').send(govde)).status).toBe(400)
    expect(db.ders.create).not.toHaveBeenCalled()
  })

  it('aynı kod için 409 döner', async () => {
    db.ders.create.mockRejectedValueOnce(prismaHatasi('P2002'))
    expect((await request(app).post('/api/dersler').send(gecerli)).status).toBe(409)
  })
})

describe('PUT /api/dersler/:id', () => {
  it('yalnızca gönderilen alanları günceller', async () => {
    db.ders.update.mockResolvedValueOnce(ders(1, 'BIL101'))
    const res = await request(app).put('/api/dersler/1').send({ akts: 7 })
    expect(res.status).toBe(200)
    expect(db.ders.update.mock.calls[0][0].data).toEqual({ akts: 7 })
  })

  it('boş gövde için 400, olmayan ders için 404, kod çakışmasında 409 döner', async () => {
    expect((await request(app).put('/api/dersler/1').send({})).status).toBe(400)
    db.ders.update.mockRejectedValueOnce(prismaHatasi('P2025'))
    expect((await request(app).put('/api/dersler/99').send({ akts: 3 })).status).toBe(404)
    db.ders.update.mockRejectedValueOnce(prismaHatasi('P2002'))
    expect((await request(app).put('/api/dersler/1').send({ kod: 'BIL102' })).status).toBe(409)
  })
})

describe('DELETE /api/dersler/:id', () => {
  it('siler (204), yoksa 404', async () => {
    db.ders.delete.mockResolvedValueOnce({})
    expect((await request(app).delete('/api/dersler/1')).status).toBe(204)
    db.ders.delete.mockRejectedValueOnce(prismaHatasi('P2025'))
    expect((await request(app).delete('/api/dersler/99')).status).toBe(404)
  })

  it('FR-02.4: kaydı/planı olan ders silinemez, 409 döner', async () => {
    db.ders.delete.mockRejectedValueOnce(prismaHatasi('P2003'))
    expect((await request(app).delete('/api/dersler/1')).status).toBe(409)
  })
})

describe('ön koşullar', () => {
  it('GET ön koşul listesini döner', async () => {
    db.ders.findUnique.mockResolvedValueOnce(ders(5, 'BIL305', [{ id: 2, kod: 'BIL204', ad: 'X' }]))
    const res = await request(app).get('/api/dersler/5/onkosullar')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([{ id: 2, kod: 'BIL204', ad: 'X' }])
  })

  it('POST ön koşul ekler (201)', async () => {
    db.ders.findUnique
      .mockResolvedValueOnce({ id: 5 }) // ders
      .mockResolvedValueOnce({ id: 2 }) // ön koşul
      .mockResolvedValueOnce(ders(5, 'BIL305', [{ id: 2, kod: 'BIL204', ad: 'X' }])) // güncel
    db.dersOnkosul.findMany.mockResolvedValueOnce([])
    db.dersOnkosul.create.mockResolvedValueOnce({})
    const res = await request(app).post('/api/dersler/5/onkosullar').send({ onkosul_ders_id: 2 })
    expect(res.status).toBe(201)
    expect(db.dersOnkosul.create.mock.calls[0][0].data).toEqual({ ders_id: 5, onkosul_ders_id: 2 })
  })

  it('FR-02.3: ders kendi ön koşulu olamaz (400)', async () => {
    const res = await request(app).post('/api/dersler/5/onkosullar').send({ onkosul_ders_id: 5 })
    expect(res.status).toBe(400)
    expect(db.dersOnkosul.create).not.toHaveBeenCalled()
  })

  it('FR-02.5: doğrudan döngü (A→B varken B→A) reddedilir (409)', async () => {
    // Mevcut: 1 (A) ön koşulu 2 (B). Şimdi B (2) için ön koşul olarak A (1) eklenmek isteniyor.
    db.ders.findUnique.mockResolvedValueOnce({ id: 2 }).mockResolvedValueOnce({ id: 1 })
    db.dersOnkosul.findMany.mockResolvedValueOnce([{ ders_id: 1, onkosul_ders_id: 2 }])
    const res = await request(app).post('/api/dersler/2/onkosullar').send({ onkosul_ders_id: 1 })
    expect(res.status).toBe(409)
    expect(db.dersOnkosul.create).not.toHaveBeenCalled()
  })

  it('FR-02.5: dolaylı döngü (A→B→C varken C→A) reddedilir (409)', async () => {
    db.ders.findUnique.mockResolvedValueOnce({ id: 3 }).mockResolvedValueOnce({ id: 1 })
    db.dersOnkosul.findMany.mockResolvedValueOnce([
      { ders_id: 1, onkosul_ders_id: 2 },
      { ders_id: 2, onkosul_ders_id: 3 },
    ])
    const res = await request(app).post('/api/dersler/3/onkosullar').send({ onkosul_ders_id: 1 })
    expect(res.status).toBe(409)
  })

  it('döngü olmayan elmas biçimli zincire izin verilir (D→B, D→C, B→A, C→A)', async () => {
    db.ders.findUnique
      .mockResolvedValueOnce({ id: 4 })
      .mockResolvedValueOnce({ id: 3 })
      .mockResolvedValueOnce(ders(4, 'BIL404'))
    db.dersOnkosul.findMany.mockResolvedValueOnce([
      { ders_id: 4, onkosul_ders_id: 2 },
      { ders_id: 2, onkosul_ders_id: 1 },
      { ders_id: 3, onkosul_ders_id: 1 },
    ])
    db.dersOnkosul.create.mockResolvedValueOnce({})
    expect((await request(app).post('/api/dersler/4/onkosullar').send({ onkosul_ders_id: 3 })).status).toBe(201)
  })

  it('mükerrer ön koşul 409, olmayan ders 404, olmayan ön koşul 400 döner', async () => {
    db.ders.findUnique.mockResolvedValueOnce({ id: 5 }).mockResolvedValueOnce({ id: 2 })
    db.dersOnkosul.findMany.mockResolvedValueOnce([])
    db.dersOnkosul.create.mockRejectedValueOnce(prismaHatasi('P2002'))
    expect((await request(app).post('/api/dersler/5/onkosullar').send({ onkosul_ders_id: 2 })).status).toBe(409)

    db.ders.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 2 })
    expect((await request(app).post('/api/dersler/99/onkosullar').send({ onkosul_ders_id: 2 })).status).toBe(404)

    db.ders.findUnique.mockResolvedValueOnce({ id: 5 }).mockResolvedValueOnce(null)
    expect((await request(app).post('/api/dersler/5/onkosullar').send({ onkosul_ders_id: 98 })).status).toBe(400)
  })

  it('DELETE ilişkiyi siler (204), yoksa 404', async () => {
    db.dersOnkosul.delete.mockResolvedValueOnce({})
    expect((await request(app).delete('/api/dersler/5/onkosullar/2')).status).toBe(204)
    expect(db.dersOnkosul.delete.mock.calls[0][0].where).toEqual({
      ders_id_onkosul_ders_id: { ders_id: 5, onkosul_ders_id: 2 },
    })
    db.dersOnkosul.delete.mockRejectedValueOnce(prismaHatasi('P2025'))
    expect((await request(app).delete('/api/dersler/5/onkosullar/3')).status).toBe(404)
  })
})
