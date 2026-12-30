import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { gecersizGovde, idOku, prismaKodu, sunucuHatasi } from '../lib/http.js'

export const donemlerRouter = Router()

// NOT: Dönem ekleme/güncelleme/silme ileride yalnızca yönetici/danışman rolüne açılacak
// (FR-02.2, FR-11). Yetkilendirme bu issue'nun kapsamı dışındadır.

const donemAlanlari = { id: true, kod: true, yil: true, tip: true, sira: true } as const

// Dönem kodu kullanıcıdan alınmaz, yıl ve tipten üretilir: "2027-BAHAR".
// Veri tabanında da aynı kural CHECK kısıtıyla korunur (kod = yil || '-' || tip).
const kodUret = (yil: number, tip: 'GUZ' | 'BAHAR') => `${yil}-${tip}`

// sira: dönemlerin kronolojik sırası (1, 2, 3 …). Kural motoru "önceki dönem" hesabında kullanır.
const donemSemasi = z.object({
  yil: z.number().int().min(2000).max(2100),
  tip: z.enum(['GUZ', 'BAHAR']),
  sira: z.number().int().min(1).max(1000),
})
const guncellemeSemasi = donemSemasi
  .partial()
  .refine((g) => Object.keys(g).length > 0, { message: 'En az bir alan gönderilmelidir.' })

// Benzersizlik çakışması (aynı yıl+tip, aynı kod veya aynı sıra) için ortak yanıt.
const CAKISMA = 'Bu yıl ve tipte ya da bu sırada bir dönem zaten var.'

// GET /api/donemler — kronolojik sırayla
donemlerRouter.get('/', async (_req, res) => {
  try {
    const donemler = await prisma.donem.findMany({ select: donemAlanlari, orderBy: { sira: 'asc' } })
    // Ekranlar bu dönemle açılır. Ayar boşsa hiçbir dönem işaretlenmez.
    const planlamaDonemi = process.env['PLANLAMA_DONEMI']
    res.json(donemler.map((d) => ({ ...d, planlama: d.kod === planlamaDonemi })))
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// GET /api/donemler/:id
donemlerRouter.get('/:id', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz dönem id.' })
    return
  }
  try {
    const donem = await prisma.donem.findUnique({ where: { id }, select: donemAlanlari })
    if (!donem) {
      res.status(404).json({ error: 'Dönem bulunamadı.' })
      return
    }
    res.json(donem)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/donemler
donemlerRouter.post('/', async (req, res) => {
  const govde = donemSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  const { yil, tip, sira } = govde.data
  try {
    const donem = await prisma.donem.create({
      data: { kod: kodUret(yil, tip), yil, tip, sira },
      select: donemAlanlari,
    })
    res.status(201).json(donem)
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: CAKISMA })
      return
    }
    sunucuHatasi(res, err)
  }
})

// PUT /api/donemler/:id — yıl veya tip değişirse kod da yeniden üretilir
donemlerRouter.put('/:id', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz dönem id.' })
    return
  }
  const govde = guncellemeSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  try {
    const mevcut = await prisma.donem.findUnique({ where: { id }, select: { yil: true, tip: true } })
    if (!mevcut) {
      res.status(404).json({ error: 'Dönem bulunamadı.' })
      return
    }
    const yil = govde.data.yil ?? mevcut.yil
    const tip = govde.data.tip ?? mevcut.tip
    const donem = await prisma.donem.update({
      where: { id },
      data: { ...govde.data, kod: kodUret(yil, tip) },
      select: donemAlanlari,
    })
    res.json(donem)
  } catch (err) {
    const kod = prismaKodu(err)
    if (kod === 'P2002') {
      res.status(409).json({ error: CAKISMA })
      return
    }
    if (kod === 'P2025') {
      res.status(404).json({ error: 'Dönem bulunamadı.' })
      return
    }
    sunucuHatasi(res, err)
  }
})

// DELETE /api/donemler/:id — ders kaydı, planı veya AI önerisi olan dönem silinemez → 409
donemlerRouter.delete('/:id', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz dönem id.' })
    return
  }
  try {
    await prisma.donem.delete({ where: { id } })
    res.status(204).end()
  } catch (err) {
    const kod = prismaKodu(err)
    if (kod === 'P2025') {
      res.status(404).json({ error: 'Dönem bulunamadı.' })
      return
    }
    if (kod === 'P2003') {
      res.status(409).json({ error: 'Bu döneme bağlı ders kaydı, plan veya AI önerisi var; silinemez.' })
      return
    }
    sunucuHatasi(res, err)
  }
})
