import express, { type ErrorRequestHandler } from 'express'
import { healthRouter } from './routes/health.js'
import { planlarRouter } from './routes/planlar.js'
import { ogrencilerRouter } from './routes/ogrenciler.js'
import { donemlerRouter } from './routes/donemler.js'
import { derslerRouter } from './routes/dersler.js'
import { kayitlarRouter } from './routes/kayitlar.js'
import { oneriGecmisi, onerilerRouter } from './routes/oneriler.js'
import { authRouter } from './routes/auth.js'
import {
  danismanKaynagi,
  ogrenciKaynagi,
  oturumGerekli,
  rolGerekli,
  yazmaYoneticiye,
} from './auth/yetki.js'
import { danismanlarRouter } from './routes/danismanlar.js'

// Son savunma hattı: hiçbir hata yığın izi/HTML olarak istemciye ulaşmamalı (NFR-11).
// Express'in 4 parametreli imzası zorunludur; `_next` kullanılmasa da silinmemeli.
const hataYakalayici: ErrorRequestHandler = (err, _req, res, _next) => {
  // body-parser istemci hatalarını (bozuk JSON → 400, büyük gövde → 413) status ile işaretler.
  const durum = typeof err?.status === 'number' ? err.status : undefined
  if (durum === 400 || durum === 413) {
    res.status(durum).json({ error: 'Geçersiz istek gövdesi.' })
    return
  }
  // Tam hata yalnızca sunucu günlüğüne gider; istemciye iç ayrıntı verilmez.
  console.error(err)
  res.status(500).json({ error: 'Sunucu hatası' })
}

export function createApp() {
  const app = express()
  // Sunucu teknolojisini ifşa etmemek için X-Powered-By başlığı kapatılır.
  app.disable('x-powered-by')
  // Plan isteği küçüktür (en çok 20 ders kodu); 10kb sınırı büyük gövdeyle DoS'u keser.
  app.use(express.json({ limit: '10kb' }))

  // Herkese açık uçlar
  app.use('/api/health', healthRouter)
  app.use('/api/auth', authRouter)

  // Buradan sonraki HER uç oturum ister; yeni eklenen router'lar da kendiliğinden korunur (FR-11.3).
  app.use('/api', oturumGerekli)
  app.use(['/api/dersler', '/api/donemler'], yazmaYoneticiye)
  app.post('/api/ogrenciler', rolGerekli('YONETICI'))
  app.use('/api/ogrenciler/:id', ogrenciKaynagi)
  app.use('/api/ogrenciler/:id/kayitlar', yazmaYoneticiye) // öğrenci kendi notunu değiştiremez
  app.use('/api/danismanlar', rolGerekli('DANISMAN', 'YONETICI'))
  app.use('/api/danismanlar/:id', danismanKaynagi)

  app.use('/api/planlar', planlarRouter)
  app.get('/api/ogrenciler/:id/oneriler', oneriGecmisi)
  app.use('/api/ogrenciler', ogrencilerRouter)
  app.use('/api/donemler', donemlerRouter)
  app.use('/api/dersler', derslerRouter)
  app.use('/api/oneriler', onerilerRouter)
  app.use('/api/ogrenciler/:ogrenciId/kayitlar', kayitlarRouter)
  app.use('/api/danismanlar', danismanlarRouter)

  // Tanımsız uçlar için JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Bulunamadı' })
  })

  app.use(hataYakalayici)

  return app
}
