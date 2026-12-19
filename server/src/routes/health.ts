import { Router } from 'express'
import { prisma } from '../db.js'

export const healthRouter = Router()

// GET /api/health — API'nin ve veri tabanı bağlantısının durumunu döndürür.
healthRouter.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', database: 'up' })
  } catch {
    // Veri tabanı kapalı olsa bile API çökmez; durumu bildirir.
    res.status(503).json({ status: 'degraded', database: 'down' })
  }
})
