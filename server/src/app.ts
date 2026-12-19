import express from 'express'
import { healthRouter } from './routes/health.js'

export function createApp() {
  const app = express()
  app.use(express.json())

  app.use('/api/health', healthRouter)

  // Tanımsız uçlar için JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Bulunamadı' })
  })

  return app
}
