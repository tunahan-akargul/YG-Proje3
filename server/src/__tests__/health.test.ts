import { describe, it, expect, vi } from 'vitest'
import request from 'supertest'

// Testler gerçek veri tabanına bağlanmaz; Prisma istemcisi taklit edilir.
const queryRaw = vi.fn()
vi.mock('../db.js', () => ({ prisma: { $queryRaw: queryRaw } }))

const { createApp } = await import('../app.js')

describe('GET /api/health', () => {
  it('veri tabanı erişilebilirse ok döner', async () => {
    queryRaw.mockResolvedValueOnce([{ '?column?': 1 }])
    const res = await request(createApp()).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok', database: 'up' })
  })

  it('veri tabanı kapalıysa çökmeden 503 döner', async () => {
    queryRaw.mockRejectedValueOnce(new Error('bağlantı yok'))
    const res = await request(createApp()).get('/api/health')
    expect(res.status).toBe(503)
    expect(res.body).toEqual({ status: 'degraded', database: 'down' })
  })

  it('bilinmeyen uç için 404 döner', async () => {
    const res = await request(createApp()).get('/api/yok')
    expect(res.status).toBe(404)
  })
})
