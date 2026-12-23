import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { gecersizGovde, idOku, prismaKodu, sunucuHatasi } from '../lib/http.js'

// /api/ogrenciler/:ogrenciId/kayitlar — öğrencinin ders kayıtları (FR-03).
// Kayıt = öğrencinin bir dönemde aldığı ders ve harf notu. "Geçti/kaldı" durumu saklanmaz,
// harf notundan türetilir (şema notu). Planlanan dersler kayıt değil, dönem planıdır (/api/planlar).
export const kayitlarRouter = Router({ mergeParams: true })

const kayitAlanlari = {
  id: true,
  ogrenci_id: true,
  harf_notu: true,
  ders: { select: { id: true, kod: true, ad: true, akts: true } },
  donem: { select: { id: true, kod: true, sira: true } },
} as const

const HARF_NOTLARI = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF'] as const

const olusturmaSemasi = z.object({
  ders_id: z.number().int().positive(),
  donem_id: z.number().int().positive(),
  harf_notu: z.enum(HARF_NOTLARI),
})
// Ders veya dönem değiştirmek yerine kayıt silinip yeniden eklenir; yalnızca not düzeltilebilir.
const guncellemeSemasi = z.object({ harf_notu: z.enum(HARF_NOTLARI) })

function ogrenciIdOku(deger: unknown): number | null {
  return idOku(typeof deger === 'string' ? deger : undefined)
}

// GET /api/ogrenciler/:ogrenciId/kayitlar — dönem sırasına göre, sonra ders koduna göre
kayitlarRouter.get('/', async (req, res) => {
  const ogrenciId = ogrenciIdOku((req.params as Record<string, unknown>)['ogrenciId'])
  if (ogrenciId === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }
  try {
    const ogrenci = await prisma.ogrenci.findUnique({ where: { id: ogrenciId }, select: { id: true } })
    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    const kayitlar = await prisma.dersKaydi.findMany({
      where: { ogrenci_id: ogrenciId },
      select: kayitAlanlari,
      orderBy: [{ donem: { sira: 'asc' } }, { ders: { kod: 'asc' } }],
    })
    res.json(kayitlar)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/ogrenciler/:ogrenciId/kayitlar
kayitlarRouter.post('/', async (req, res) => {
  const ogrenciId = ogrenciIdOku((req.params as Record<string, unknown>)['ogrenciId'])
  if (ogrenciId === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }
  const govde = olusturmaSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  try {
    const [ogrenci, ders, donem] = await Promise.all([
      prisma.ogrenci.findUnique({ where: { id: ogrenciId }, select: { id: true } }),
      prisma.ders.findUnique({ where: { id: govde.data.ders_id }, select: { id: true } }),
      prisma.donem.findUnique({ where: { id: govde.data.donem_id }, select: { id: true } }),
    ])
    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    if (!ders) {
      res.status(400).json({ error: 'Ders bulunamadı.' })
      return
    }
    if (!donem) {
      res.status(400).json({ error: 'Dönem bulunamadı.' })
      return
    }
    const kayit = await prisma.dersKaydi.create({
      data: { ogrenci_id: ogrenciId, ...govde.data },
      select: kayitAlanlari,
    })
    res.status(201).json(kayit)
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: 'Öğrenci bu dersi bu dönemde zaten almış.' })
      return
    }
    sunucuHatasi(res, err)
  }
})

// PUT /api/ogrenciler/:ogrenciId/kayitlar/:kayitId — yalnızca harf notu
kayitlarRouter.put('/:kayitId', async (req, res) => {
  const ogrenciId = ogrenciIdOku((req.params as Record<string, unknown>)['ogrenciId'])
  const kayitId = idOku(req.params['kayitId'])
  if (ogrenciId === null || kayitId === null) {
    res.status(400).json({ error: 'Geçersiz id.' })
    return
  }
  const govde = guncellemeSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  try {
    // Başka öğrencinin kaydına bu yoldan erişilemesin.
    const mevcut = await prisma.dersKaydi.findFirst({
      where: { id: kayitId, ogrenci_id: ogrenciId },
      select: { id: true },
    })
    if (!mevcut) {
      res.status(404).json({ error: 'Ders kaydı bulunamadı.' })
      return
    }
    const kayit = await prisma.dersKaydi.update({
      where: { id: kayitId },
      data: { harf_notu: govde.data.harf_notu },
      select: kayitAlanlari,
    })
    res.json(kayit)
  } catch (err) {
    if (prismaKodu(err) === 'P2025') {
      res.status(404).json({ error: 'Ders kaydı bulunamadı.' })
      return
    }
    sunucuHatasi(res, err)
  }
})

// DELETE /api/ogrenciler/:ogrenciId/kayitlar/:kayitId
kayitlarRouter.delete('/:kayitId', async (req, res) => {
  const ogrenciId = ogrenciIdOku((req.params as Record<string, unknown>)['ogrenciId'])
  const kayitId = idOku(req.params['kayitId'])
  if (ogrenciId === null || kayitId === null) {
    res.status(400).json({ error: 'Geçersiz id.' })
    return
  }
  try {
    const silinen = await prisma.dersKaydi.deleteMany({ where: { id: kayitId, ogrenci_id: ogrenciId } })
    if (silinen.count === 0) {
      res.status(404).json({ error: 'Ders kaydı bulunamadı.' })
      return
    }
    res.status(204).end()
  } catch (err) {
    sunucuHatasi(res, err)
  }
})
