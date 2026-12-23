import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { gecersizGovde, idOku, prismaKodu, sunucuHatasi } from '../lib/http.js'

export const derslerRouter = Router()

// NOT: Ders/ön koşul yönetimi ileride yalnızca yönetici/danışman rolüne açılacak
// (FR-02.2, FR-11). Yetkilendirme bu issue'nun kapsamı dışındadır.

// Yanıtta dönecek alanlar. Ön koşullar, ilişki satırı yerine ders kodu/adı olarak düzleştirilir.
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
  onkosullar: { select: { onkosul: { select: { id: true, kod: true, ad: true } } } },
} as const

type DersSatiri = {
  onkosullar: { onkosul: { id: number; kod: string; ad: string } }[]
} & Record<string, unknown>

const dersYaniti = ({ onkosullar, ...ders }: DersSatiri) => ({
  ...ders,
  onkosullar: onkosullar.map((o) => o.onkosul).sort((a, b) => a.kod.localeCompare(b.kod)),
})

// Sınırlar veri tabanındaki CHECK kısıtlarıyla aynıdır (FR-02.3):
// kod ^[A-Z]{3}[0-9]{3}$, akts 1–15, sinif 1–4, min_tamamlanan_akts > 0.
const dersSemasi = z.object({
  kod: z.string().regex(/^[A-Z]{3}[0-9]{3}$/, 'Ders kodu 3 büyük harf + 3 rakam olmalıdır (ör. BIL101).'),
  ad: z.string().trim().min(2).max(100),
  akts: z.number().int().min(1).max(15),
  sinif: z.number().int().min(1).max(4),
  acilma_donemi: z.enum(['GUZ', 'BAHAR', 'HER_IKISI']),
  tur: z.enum(['ZORUNLU', 'SECMELI']),
  min_tamamlanan_akts: z.number().int().min(1).max(500).nullable().default(null),
  etiketler: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
})
// Güncellemede varsayılan değer OLMAMALI: gönderilmeyen alan sessizce sıfırlanmasın.
const guncellemeSemasi = z
  .object({
    ...dersSemasi.shape,
    min_tamamlanan_akts: z.number().int().min(1).max(500).nullable(),
    etiketler: z.array(z.string().trim().min(1).max(30)).max(10),
  })
  .partial()
  .refine((g) => Object.keys(g).length > 0, { message: 'En az bir alan gönderilmelidir.' })

const onkosulSemasi = z.object({ onkosul_ders_id: z.number().int().positive() })

const KOD_CAKISMASI = 'Bu ders kodu zaten kullanılıyor.'

// GET /api/dersler — kod sırasıyla
derslerRouter.get('/', async (_req, res) => {
  try {
    const dersler = await prisma.ders.findMany({ select: dersAlanlari, orderBy: { kod: 'asc' } })
    res.json(dersler.map(dersYaniti))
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
    const ders = await prisma.ders.findUnique({ where: { id }, select: dersAlanlari })
    if (!ders) {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }
    res.json(dersYaniti(ders))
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
    const ders = await prisma.ders.create({ data: govde.data, select: dersAlanlari })
    res.status(201).json(dersYaniti(ders))
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: KOD_CAKISMASI })
      return
    }
    sunucuHatasi(res, err)
  }
})

// PUT /api/dersler/:id — yalnızca gönderilen alanlar değişir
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
    const ders = await prisma.ders.update({ where: { id }, data: govde.data, select: dersAlanlari })
    res.json(dersYaniti(ders))
  } catch (err) {
    const kod = prismaKodu(err)
    if (kod === 'P2002') {
      res.status(409).json({ error: KOD_CAKISMASI })
      return
    }
    if (kod === 'P2025') {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }
    sunucuHatasi(res, err)
  }
})

// DELETE /api/dersler/:id — ders kaydı, planı veya AI önerisi olan ya da başka dersin
// ön koşulu olan ders silinemez (onDelete: Restrict) → 409 (FR-02.4).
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
        error: 'Bu derse bağlı ders kaydı, plan, AI önerisi veya ön koşul ilişkisi var; silinemez.',
      })
      return
    }
    sunucuHatasi(res, err)
  }
})

// ───────────── Ön koşullar (FR-02.5) ─────────────

// `hedef` dersinden başlayıp ön koşul zincirini izler; `aranan` ders zincirde varsa true.
// Yeni kenar ders → onkosul eklenirken, onkosul zaten (dolaylı olarak) dersi gerektiriyorsa döngü olur.
async function zincirdeVarMi(hedef: number, aranan: number): Promise<boolean> {
  const kenarlar = await prisma.dersOnkosul.findMany({ select: { ders_id: true, onkosul_ders_id: true } })
  const komsular = new Map<number, number[]>()
  for (const k of kenarlar) komsular.set(k.ders_id, [...(komsular.get(k.ders_id) ?? []), k.onkosul_ders_id])

  const ziyaret = new Set<number>()
  const kuyruk = [hedef]
  while (kuyruk.length > 0) {
    const simdiki = kuyruk.pop()!
    if (simdiki === aranan) return true
    if (ziyaret.has(simdiki)) continue
    ziyaret.add(simdiki)
    kuyruk.push(...(komsular.get(simdiki) ?? []))
  }
  return false
}

// GET /api/dersler/:id/onkosullar
derslerRouter.get('/:id/onkosullar', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }
  try {
    const ders = await prisma.ders.findUnique({ where: { id }, select: dersAlanlari })
    if (!ders) {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }
    res.json(dersYaniti(ders).onkosullar)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/dersler/:id/onkosullar — { onkosul_ders_id }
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
  const { onkosul_ders_id } = govde.data
  // Bir ders kendi ön koşulu olamaz (veri tabanında CHECK ile de korunur).
  if (onkosul_ders_id === id) {
    res.status(400).json({ error: 'Bir ders kendi ön koşulu olamaz.' })
    return
  }
  try {
    const [ders, onkosul] = await Promise.all([
      prisma.ders.findUnique({ where: { id }, select: { id: true } }),
      prisma.ders.findUnique({ where: { id: onkosul_ders_id }, select: { id: true } }),
    ])
    if (!ders) {
      res.status(404).json({ error: 'Ders bulunamadı.' })
      return
    }
    if (!onkosul) {
      res.status(400).json({ error: 'Ön koşul olarak verilen ders bulunamadı.' })
      return
    }
    // Döngü (A→B→A) oluşturacak ekleme reddedilir.
    if (await zincirdeVarMi(onkosul_ders_id, id)) {
      res.status(409).json({ error: 'Bu ön koşul döngü oluşturur (ön koşul zinciri kendine döner).' })
      return
    }
    await prisma.dersOnkosul.create({ data: { ders_id: id, onkosul_ders_id } })
    const guncel = await prisma.ders.findUnique({ where: { id }, select: dersAlanlari })
    res.status(201).json(guncel ? dersYaniti(guncel) : null)
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: 'Bu ön koşul zaten ekli.' })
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
    res.status(400).json({ error: 'Geçersiz ders id.' })
    return
  }
  try {
    await prisma.dersOnkosul.delete({
      where: { ders_id_onkosul_ders_id: { ders_id: id, onkosul_ders_id: onkosulId } },
    })
    res.status(204).end()
  } catch (err) {
    if (prismaKodu(err) === 'P2025') {
      res.status(404).json({ error: 'Ön koşul ilişkisi bulunamadı.' })
      return
    }
    sunucuHatasi(res, err)
  }
})
