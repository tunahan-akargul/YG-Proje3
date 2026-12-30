import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../db.js'
import {
  belirtecOlustur,
  CEREZ_ADI,
  cerezAyarlari,
  kullaniciGetir,
  OTURUM_SURESI_MS,
} from '../auth/oturum.js'
import { kullanici, oturumGerekli } from '../auth/yetki.js'
import { gecersizGovde, sunucuHatasi } from '../lib/http.js'

export const authRouter = Router()

const girisSemasi = z.object({
  kullanici_adi: z.string().trim().min(1).max(50),
  parola: z.string().min(1).max(200),
})

// Kullanıcı yoksa da bcrypt çalıştırılır; yanıt süresinden hangi hesapların var olduğu anlaşılmaz.
const SAHTE_HASH = bcrypt.hashSync('olmayan-kullanici', 10)

// POST /api/auth/giris
authRouter.post('/giris', async (req, res) => {
  const govde = girisSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  try {
    const hesap = await prisma.kullanici.findUnique({
      where: { kullanici_adi: govde.data.kullanici_adi },
      select: { id: true, parola_hash: true },
    })
    const dogru = await bcrypt.compare(govde.data.parola, hesap?.parola_hash ?? SAHTE_HASH)
    const k = hesap && dogru ? await kullaniciGetir(hesap.id) : null
    if (!k) {
      res.status(401).json({ error: 'Kullanıcı adı veya parola hatalı.' })
      return
    }
    res.cookie(CEREZ_ADI, belirtecOlustur(k.id), { ...cerezAyarlari(), maxAge: OTURUM_SURESI_MS })
    res.json(k)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/auth/cikis
authRouter.post('/cikis', (_req, res) => {
  res.clearCookie(CEREZ_ADI, cerezAyarlari())
  res.status(204).end()
})

// GET /api/auth/ben — oturumdaki kullanıcı; sayfa yenilenince ön yüz bunu sorar
authRouter.get('/ben', oturumGerekli, (_req, res) => {
  res.json(kullanici(res))
})
