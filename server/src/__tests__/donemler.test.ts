import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import request from 'supertest'

const db = {
  donem: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}
vi.mock('../db.js', () => ({ prisma: db }))

const { createApp } = await import('../app.js')
const app = createApp()

const prismaHatasi = (code: string) => Object.assign(new Error(code), { code })
const bahar = { id: 9, kod: '2027-BAHAR', yil: 2027, tip: 'BAHAR', sira: 9 }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GET /api/donemler', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('dönemleri kronolojik sırayla ister', async () => {
    vi.stubEnv('PLANLAMA_DONEMI', '')
    db.donem.findMany.mockResolvedValueOnce([bahar])
    const res = await request(app).get('/api/donemler')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([{ ...bahar, planlama: false }])
    expect(db.donem.findMany.mock.calls[0][0].orderBy).toEqual({ sira: 'asc' })
  })

  it('yalnızca PLANLAMA_DONEMI ile seçilen dönemi işaretler (K-02)', async () => {
    vi.stubEnv('PLANLAMA_DONEMI', '2027-BAHAR')
    const guz = { id: 10, kod: '2027-GUZ', yil: 2027, tip: 'GUZ', sira: 10 }
    db.donem.findMany.mockResolvedValueOnce([bahar, guz])
    const res = await request(app).get('/api/donemler')
    expect(res.body.map((d: { planlama: boolean }) => d.planlama)).toEqual([true, false])
  })

  it('tek dönemi döner, yoksa 404', async () => {
    db.donem.findUnique.mockResolvedValueOnce(bahar)
    expect((await request(app).get('/api/donemler/9')).body.kod).toBe('2027-BAHAR')
    db.donem.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).get('/api/donemler/99')).status).toBe(404)
  })
})

describe('POST /api/donemler', () => {
  it('kodu yıl ve tipten üretir', async () => {
    db.donem.create.mockResolvedValueOnce({ id: 10, kod: '2027-GUZ', yil: 2027, tip: 'GUZ', sira: 10 })
    const res = await request(app).post('/api/donemler').send({ yil: 2027, tip: 'GUZ', sira: 10 })
    expect(res.status).toBe(201)
    expect(db.donem.create.mock.calls[0][0].data).toEqual({ kod: '2027-GUZ', yil: 2027, tip: 'GUZ', sira: 10 })
  })

  it('istemcinin gönderdiği kodu kullanmaz', async () => {
    db.donem.create.mockResolvedValueOnce(bahar)
    await request(app).post('/api/donemler').send({ yil: 2027, tip: 'BAHAR', sira: 9, kod: 'YANLIS' })
    expect(db.donem.create.mock.calls[0][0].data.kod).toBe('2027-BAHAR')
  })

  it.each([
    ['bilinmeyen tip', { yil: 2027, tip: 'YAZ', sira: 1 }],
    ['ondalıklı yıl', { yil: 2027.5, tip: 'GUZ', sira: 1 }],
    ['sıra 0', { yil: 2027, tip: 'GUZ', sira: 0 }],
    ['eksik alan', { yil: 2027 }],
  ])('geçersiz veri (%s) için 400 döner', async (_ad, govde) => {
    expect((await request(app).post('/api/donemler').send(govde)).status).toBe(400)
    expect(db.donem.create).not.toHaveBeenCalled()
  })

  it('aynı yıl+tip için 409 döner', async () => {
    db.donem.create.mockRejectedValueOnce(prismaHatasi('P2002'))
    expect((await request(app).post('/api/donemler').send({ yil: 2027, tip: 'BAHAR', sira: 9 })).status).toBe(409)
  })
})

describe('PUT /api/donemler/:id', () => {
  it('tip değişince kodu yeniden üretir', async () => {
    db.donem.findUnique.mockResolvedValueOnce({ yil: 2027, tip: 'BAHAR' })
    db.donem.update.mockResolvedValueOnce({ ...bahar, tip: 'GUZ', kod: '2027-GUZ' })
    const res = await request(app).put('/api/donemler/9').send({ tip: 'GUZ' })
    expect(res.status).toBe(200)
    expect(db.donem.update.mock.calls[0][0].data).toEqual({ tip: 'GUZ', kod: '2027-GUZ' })
  })

  it('olmayan dönem için 404 döner', async () => {
    db.donem.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).put('/api/donemler/99').send({ sira: 3 })).status).toBe(404)
  })
})

describe('DELETE /api/donemler/:id', () => {
  it('dönemi siler', async () => {
    db.donem.delete.mockResolvedValueOnce(bahar)
    expect((await request(app).delete('/api/donemler/9')).status).toBe(204)
  })

  it('olmayan dönem için 404, bağlı kaydı olan dönem için 409 döner', async () => {
    db.donem.delete.mockRejectedValueOnce(prismaHatasi('P2025'))
    expect((await request(app).delete('/api/donemler/99')).status).toBe(404)
    db.donem.delete.mockRejectedValueOnce(prismaHatasi('P2003'))
    expect((await request(app).delete('/api/donemler/1')).status).toBe(409)
  })
})
