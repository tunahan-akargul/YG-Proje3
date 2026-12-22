import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'

// Testler gerçek veri tabanına bağlanmaz; Prisma istemcisi taklit edilir.
const db = {
  ogrenci: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
  kullanici: { create: vi.fn(), delete: vi.fn() },
  danisman: { findUnique: vi.fn() },
  // $transaction(fn): taklit, fonksiyonu aynı taklit istemciyle çalıştırır.
  $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
}
vi.mock('../db.js', () => ({ prisma: db }))

const { createApp } = await import('../app.js')
const app = createApp()

// Prisma hata kodu taşıyan sahte hata
const prismaHatasi = (code: string) => Object.assign(new Error(code), { code })

const ornekOgrenci = {
  id: 1,
  takma_ad: 'Ada',
  sinif: 3,
  hedef: 'Veri bilimi alanında uzmanlaşmak istiyorum',
  ilgi_alanlari: ['veri', 'yapay zeka'],
  danisman_id: 1,
  kullanici: { kullanici_adi: 'ogr_ada' },
}

const yeniOgrenci = {
  kullanici_adi: 'ogr_yeni',
  parola: 'cok-gizli-parola-123',
  takma_ad: 'Yeni',
  sinif: 1,
  hedef: 'Oyun geliştirme öğrenmek istiyorum',
  danisman_id: 1,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GET /api/ogrenciler', () => {
  it('öğrencileri listeler ve parola hash\'ini hiç seçmez', async () => {
    db.ogrenci.findMany.mockResolvedValueOnce([ornekOgrenci])
    const res = await request(app).get('/api/ogrenciler')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([ornekOgrenci])
    const secim = db.ogrenci.findMany.mock.calls[0][0].select
    expect(JSON.stringify(secim)).not.toContain('parola')
  })

  it('veri tabanı hatasında iç ayrıntı vermeden 500 döner', async () => {
    db.ogrenci.findMany.mockRejectedValueOnce(new Error('bağlantı koptu: postgres://gizli'))
    const res = await request(app).get('/api/ogrenciler')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Sunucu hatası' })
  })
})

describe('GET /api/ogrenciler/:id', () => {
  it('var olan öğrenciyi döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce(ornekOgrenci)
    const res = await request(app).get('/api/ogrenciler/1')
    expect(res.status).toBe(200)
    expect(res.body.takma_ad).toBe('Ada')
  })

  it('olmayan öğrenci için 404 döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).get('/api/ogrenciler/999')).status).toBe(404)
  })

  it.each(['abc', '0', '-1', '1.5', '99999999999'])('geçersiz id (%s) için 400 döner', async (id) => {
    const res = await request(app).get(`/api/ogrenciler/${id}`)
    expect(res.status).toBe(400)
    expect(db.ogrenci.findUnique).not.toHaveBeenCalled()
  })
})

describe('POST /api/ogrenciler', () => {
  it('hesap + profil oluşturur, parolayı hash\'leyerek saklar', async () => {
    db.danisman.findUnique.mockResolvedValueOnce({ id: 1 })
    db.kullanici.create.mockResolvedValueOnce({ ogrenci: { ...ornekOgrenci, id: 2, takma_ad: 'Yeni' } })

    const res = await request(app).post('/api/ogrenciler').send(yeniOgrenci)

    expect(res.status).toBe(201)
    expect(res.body.takma_ad).toBe('Yeni')
    const veri = db.kullanici.create.mock.calls[0][0].data
    expect(veri.rol).toBe('OGRENCI')
    expect(veri.parola_hash).toMatch(/^\$2[aby]\$/) // bcrypt biçimi
    expect(veri.parola_hash).not.toContain(yeniOgrenci.parola)
    expect(veri.ogrenci.create).toMatchObject({ takma_ad: 'Yeni', sinif: 1, ilgi_alanlari: [] })
  })

  it.each([
    ['sınıf 5', { sinif: 5 }],
    ['sınıf 0', { sinif: 0 }],
    ['hedef 9 karakter', { hedef: '123456789' }],
    ['hedef 501 karakter', { hedef: 'a'.repeat(501) }],
    ['kısa parola', { parola: 'kisa' }],
    ['büyük harfli kullanıcı adı', { kullanici_adi: 'Ogr_Yeni' }],
  ])('geçersiz veri (%s) için 400 döner ve veri tabanına yazmaz', async (_ad, degisiklik) => {
    const res = await request(app).post('/api/ogrenciler').send({ ...yeniOgrenci, ...degisiklik })
    expect(res.status).toBe(400)
    expect(res.body.ayrintilar.length).toBeGreaterThan(0)
    expect(db.kullanici.create).not.toHaveBeenCalled()
  })

  it('olmayan danışman için 400 döner', async () => {
    db.danisman.findUnique.mockResolvedValueOnce(null)
    const res = await request(app).post('/api/ogrenciler').send(yeniOgrenci)
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Danışman bulunamadı.')
  })

  it('alınmış kullanıcı adı için 409 döner', async () => {
    db.danisman.findUnique.mockResolvedValueOnce({ id: 1 })
    db.kullanici.create.mockRejectedValueOnce(prismaHatasi('P2002'))
    expect((await request(app).post('/api/ogrenciler').send(yeniOgrenci)).status).toBe(409)
  })
})

describe('PUT /api/ogrenciler/:id', () => {
  it('yalnızca gönderilen alanları günceller', async () => {
    db.ogrenci.update.mockResolvedValueOnce({ ...ornekOgrenci, sinif: 4 })
    const res = await request(app).put('/api/ogrenciler/1').send({ sinif: 4 })
    expect(res.status).toBe(200)
    expect(res.body.sinif).toBe(4)
    expect(db.ogrenci.update.mock.calls[0][0].data).toEqual({ sinif: 4 })
  })

  it('boş gövde için 400 döner', async () => {
    expect((await request(app).put('/api/ogrenciler/1').send({})).status).toBe(400)
  })

  it('parola gibi bilinmeyen alanları yok sayar', async () => {
    db.ogrenci.update.mockResolvedValueOnce(ornekOgrenci)
    await request(app).put('/api/ogrenciler/1').send({ takma_ad: 'Ada2', parola_hash: 'x' })
    expect(db.ogrenci.update.mock.calls[0][0].data).toEqual({ takma_ad: 'Ada2' })
  })

  it('olmayan öğrenci için 404 döner', async () => {
    db.ogrenci.update.mockRejectedValueOnce(prismaHatasi('P2025'))
    expect((await request(app).put('/api/ogrenciler/999').send({ sinif: 2 })).status).toBe(404)
  })
})

describe('DELETE /api/ogrenciler/:id', () => {
  it('öğrenciyi ve giriş hesabını siler', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce({ kullanici_id: 10 })
    const res = await request(app).delete('/api/ogrenciler/1')
    expect(res.status).toBe(204)
    expect(db.ogrenci.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    expect(db.kullanici.delete).toHaveBeenCalledWith({ where: { id: 10 } })
  })

  it('olmayan öğrenci için 404 döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce(null)
    expect((await request(app).delete('/api/ogrenciler/999')).status).toBe(404)
  })

  it('kaydı olan öğrenci için 409 döner', async () => {
    db.ogrenci.findUnique.mockResolvedValueOnce({ kullanici_id: 10 })
    db.ogrenci.delete.mockRejectedValueOnce(prismaHatasi('P2003'))
    expect((await request(app).delete('/api/ogrenciler/1')).status).toBe(409)
  })
})
