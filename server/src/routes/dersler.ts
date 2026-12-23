
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import {
  gecersizGovde,
  idOku,
  prismaKodu,
  sunucuHatasi,
} from '../lib/http.js'

export const derslerRouter = Router()

const dersSemasi = z.object({
  kod: z.string().regex(/^[A-Z]{3}[0-9]{3}$/),
  ad: z.string().trim().min(2).max(100),
  akts: z.number().int().min(1).max(15),
  sinif: z.number().int().min(1).max(4),
  acilma_donemi: z.enum(['GUZ', 'BAHAR', 'HER_IKISI']),
  tur: z.enum(['ZORUNLU', 'SECMELI']),
  min_tamamlanan_akts: z.number().int().positive().nullable().optional(),
  etiketler: z.array(z.string()).optional(),
})

const guncellemeSemasi = dersSemasi
  .partial()
  .refine((data) => Object.keys(data).length > 0)

const dersAlanlari = {
  id: true,
  kod: true,
  ad: true,
  akts: true,
  sinif: true,
  acilma_donemi: true,
  tur: true,
  min_tamamlanan_akts: true,
  etiketler: true,
  onkosullar: {
    select: {
      onkosul: {
        select: {
          id: true,
          kod: true,
          ad: true,
        },
      },
    },
  },
} as const

// GET /api/dersler
derslerRouter.get('/', async (_req, res) => {
  try {
    const dersler = await prisma.ders.findMany({
      select: dersAlanlari,
      orderBy: { kod: 'asc' },
    })

    res.json(dersler)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// GET /api/dersler/:id
derslerRouter.get('/:id', async (req, res) => {
  const id = idOku(req.params.id)

  if (id === null) {
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }

  try {
    const ders = await prisma.ders.findUnique({
      where: { id },
      select: dersAlanlari,
    })

    if (!ders) {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }

    res.json(ders)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/dersler
derslerRouter.post('/', async (req, res) => {
  const govde = dersSemasi.safeParse(req.body)

  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }

  try {
    const ders = await prisma.ders.create({
      data: govde.data,
      select: dersAlanlari,
    })

    res.status(201).json(ders)
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: 'Ders kodu zaten mevcut.' })
      return
    }

    sunucuHatasi(res, err)
  }
})

// PUT /api/dersler/:id
derslerRouter.put('/:id', async (req, res) => {
  const id = idOku(req.params.id)

  if (id === null) {
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }

  const govde = guncellemeSemasi.safeParse(req.body)

  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }

  try {
    const ders = await prisma.ders.update({
      where: { id },
      data: govde.data,
      select: dersAlanlari,
    })

    res.json(ders)
  } catch (err) {
    const kod = prismaKodu(err)

    if (kod === 'P2025') {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }

    if (kod === 'P2002') {
      res.status(409).json({ error: 'Ders kodu zaten mevcut.' })
      return
    }

    sunucuHatasi(res, err)
  }
})

// DELETE /api/dersler/:id
derslerRouter.delete('/:id', async (req, res) => {
  const id = idOku(req.params.id)

  if (id === null) {
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }

  try {
    await prisma.ders.delete({ where: { id } })
    res.status(204).end()
  } catch (err) {
    const kod = prismaKodu(err)

    if (kod === 'P2025') {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }

    if (kod === 'P2003') {
      res.status(409).json({
        error: 'Ders başka kayıtlarda kullanıldığı için silinemiyor.',
      })
      return
    }

    sunucuHatasi(res, err)
  }
})

// GET /api/dersler/:id/onkosullar
derslerRouter.get('/:id/onkosullar', async (req, res) => {
  const id = idOku(req.params.id)

  if (id === null) {
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }

  try {
    const ders = await prisma.ders.findUnique({
      where: { id },
      select: {
        id: true,
        onkosullar: {
          select: {
            onkosul: {
              select: {
                id: true,
                kod: true,
                ad: true,
                akts: true,
              },
            },
          },
        },
      },
    })

    if (!ders) {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }

    res.json(ders.onkosullar.map((item) => item.onkosul))
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

const onkosulSemasi = z.object({
  onkosul_ders_id: z.number().int().positive(),
})

// POST /api/dersler/:id/onkosullar
derslerRouter.post('/:id/onkosullar', async (req, res) => {
  const id = idOku(req.params.id)

  if (id === null) {
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }

  const govde = onkosulSemasi.safeParse(req.body)

  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }

  const onkosulId = govde.data.onkosul_ders_id

  if (id === onkosulId) {
    res.status(400).json({
      error: 'Bir ders kendisinin ön koşulu olamaz.',
    })
    return
  }

  try {
    const [ders, onkosul] = await Promise.all([
      prisma.ders.findUnique({
        where: { id },
        select: { id: true },
      }),
      prisma.ders.findUnique({
        where: { id: onkosulId },
        select: { id: true },
      }),
    ])

    if (!ders || !onkosul) {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }

    const iliskiler = await prisma.dersOnkosul.findMany({
      select: {
        ders_id: true,
        onkosul_ders_id: true,
      },
    })

    const ziyaretEdilen = new Set<number>()

    function donguVarMi(mevcutId: number): boolean {
      if (mevcutId === id) return true
      if (ziyaretEdilen.has(mevcutId)) return false

      ziyaretEdilen.add(mevcutId)

      return iliskiler
        .filter((item) => item.ders_id === mevcutId)
        .some((item) => donguVarMi(item.onkosul_ders_id))
    }

    if (donguVarMi(onkosulId)) {
      res.status(400).json({
        error: 'Ön koşul döngüsü oluşturulamaz.',
      })
      return
    }

    const sonuc = await prisma.dersOnkosul.create({
      data: {
        ders_id: id,
        onkosul_ders_id: onkosulId,
      },
    })

    res.status(201).json(sonuc)
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: 'Ön koşul zaten mevcut.' })
      return
    }

    sunucuHatasi(res, err)
  }
})

// DELETE /api/dersler/:id/onkosullar/:onkosulId
derslerRouter.delete('/:id/onkosullar/:onkosulId', async (req, res) => {
  const id = idOku(req.params.id)
  const onkosulId = idOku(req.params.onkosulId)

  if (id === null || onkosulId === null) {
    res.status(400).json({ error: 'Geçersiz id.' })
    return
  }

  try {
    await prisma.dersOnkosul.delete({
      where: {
        ders_id_onkosul_ders_id: {
          ders_id: id,
          onkosul_ders_id: onkosulId,
        },
      },
    })

    res.status(204).end()
  } catch (err) {
    if (prismaKodu(err) === 'P2025') {
      res.status(404).json({ error: 'Ön koşul bulunamadı.' })
      return
    }

    sunucuHatasi(res, err)
  }
})
