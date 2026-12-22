import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../db.js'
import { gecersizGovde, idOku, prismaKodu, sunucuHatasi } from '../lib/http.js'

export const ogrencilerRouter = Router()

// NOT: Kimlik doğrulama/yetkilendirme (öğrenci yalnız kendi profilini görür, danışman
// yalnız kendi öğrencilerini) bu issue'nun kapsamı dışındadır; FR-11 / P3-20 ile eklenecek.

// Yanıtta dönecek alanlar. parola_hash ASLA seçilmez; böylece yanlışlıkla sızamaz (NFR-11).
const ogrenciAlanlari = {
  id: true,
  takma_ad: true,
  sinif: true,
  hedef: true,
  ilgi_alanlari: true,
  danisman_id: true,
  kullanici: { select: { kullanici_adi: true } },
} as const

// Profil alanları (FR-01). Sınırlar veri tabanındaki CHECK kısıtlarıyla aynıdır:
// sinif 1–4, hedef 10–500 karakter (FR-01.2). Kişisel veri alanı yoktur (FR-01.3, NFR-03).
const profilSemasi = z.object({
  takma_ad: z.string().trim().min(2).max(50),
  sinif: z.number().int().min(1).max(4),
  hedef: z.string().trim().min(10).max(500),
  ilgi_alanlari: z.array(z.string().trim().min(1).max(30)).max(10),
  danisman_id: z.number().int().positive(),
})

// Yeni öğrenci = giriş hesabı (Kullanici, rol OGRENCI) + profil (Ogrenci).
// Parola en az 12 karakter: seed'deki SEED_PAROLA kuralıyla aynı.
// ilgi_alanlari yalnızca oluştururken varsayılan olarak [] alır. Güncellemede varsayılan
// OLMAMALI: aksi halde gönderilmediği her güncellemede mevcut ilgi alanları silinirdi.
const olusturmaSemasi = profilSemasi.extend({
  ilgi_alanlari: profilSemasi.shape.ilgi_alanlari.default([]),
  kullanici_adi: z.string().regex(/^[a-z0-9_]{3,50}$/, 'küçük harf, rakam ve _ (3–50 karakter)'),
  parola: z.string().min(12).max(72), // bcrypt 72 bayttan sonrasını yok sayar
})

// Güncellemede tüm alanlar isteğe bağlıdır ama en az biri gönderilmelidir.
// Hesap bilgileri (kullanıcı adı, parola) bu uçtan değiştirilmez.
const guncellemeSemasi = profilSemasi
  .partial()
  .refine((g) => Object.keys(g).length > 0, { message: 'En az bir alan gönderilmelidir.' })

// GET /api/ogrenciler — tüm öğrenciler (id sırasıyla)
ogrencilerRouter.get('/', async (_req, res) => {
  try {
    const ogrenciler = await prisma.ogrenci.findMany({
      select: ogrenciAlanlari,
      orderBy: { id: 'asc' },
    })
    res.json(ogrenciler)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// GET /api/ogrenciler/:id — tek öğrenci
ogrencilerRouter.get('/:id', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }
  try {
    const ogrenci = await prisma.ogrenci.findUnique({ where: { id }, select: ogrenciAlanlari })
    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    res.json(ogrenci)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/ogrenciler — hesap + profil birlikte oluşturulur
ogrencilerRouter.post('/', async (req, res) => {
  const govde = olusturmaSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  const { kullanici_adi, parola, danisman_id, ...profil } = govde.data

  try {
    // Danışman yoksa FK hatası (500) yerine anlaşılır bir 400 dönelim.
    const danisman = await prisma.danisman.findUnique({ where: { id: danisman_id }, select: { id: true } })
    if (!danisman) {
      res.status(400).json({ error: 'Danışman bulunamadı.' })
      return
    }

    // Parola düz metin saklanmaz; bcrypt ile hash'lenir (NFR-11).
    const parola_hash = await bcrypt.hash(parola, 10)

    // İç içe oluşturma: Kullanici ve Ogrenci tek işlemde yazılır; biri başarısızsa ikisi de geri alınır.
    const kullanici = await prisma.kullanici.create({
      data: {
        kullanici_adi,
        parola_hash,
        rol: 'OGRENCI',
        ogrenci: { create: { ...profil, danisman_id } },
      },
      select: { ogrenci: { select: ogrenciAlanlari } },
    })
    res.status(201).json(kullanici.ogrenci)
  } catch (err) {
    if (prismaKodu(err) === 'P2002') {
      res.status(409).json({ error: 'Bu kullanıcı adı zaten kullanılıyor.' })
      return
    }
    sunucuHatasi(res, err)
  }
})

// PUT /api/ogrenciler/:id — profil alanlarını günceller (yalnızca gönderilenler değişir)
ogrencilerRouter.put('/:id', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }
  const govde = guncellemeSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }

  try {
    if (govde.data.danisman_id !== undefined) {
      const danisman = await prisma.danisman.findUnique({
        where: { id: govde.data.danisman_id },
        select: { id: true },
      })
      if (!danisman) {
        res.status(400).json({ error: 'Danışman bulunamadı.' })
        return
      }
    }
    const ogrenci = await prisma.ogrenci.update({ where: { id }, data: govde.data, select: ogrenciAlanlari })
    res.json(ogrenci)
  } catch (err) {
    if (prismaKodu(err) === 'P2025') {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    sunucuHatasi(res, err)
  }
})

// DELETE /api/ogrenciler/:id — profil ve giriş hesabı birlikte silinir.
// Ders kaydı, planı veya AI önerisi olan öğrenci silinemez (ilişkiler onDelete: Restrict) → 409.
ogrencilerRouter.delete('/:id', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }

  try {
    const silindi = await prisma.$transaction(async (tx) => {
      const ogrenci = await tx.ogrenci.findUnique({ where: { id }, select: { kullanici_id: true } })
      if (!ogrenci) return false
      // Önce Ogrenci (Kullanici'ya bağlı), sonra Kullanici silinir; hata olursa ikisi de geri alınır.
      await tx.ogrenci.delete({ where: { id } })
      await tx.kullanici.delete({ where: { id: ogrenci.kullanici_id } })
      return true
    })
    if (!silindi) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    res.status(204).end()
  } catch (err) {
    if (prismaKodu(err) === 'P2003') {
      res.status(409).json({ error: 'Öğrencinin ders kaydı, planı veya AI önerisi var; silinemez.' })
      return
    }
    sunucuHatasi(res, err)
  }
})
