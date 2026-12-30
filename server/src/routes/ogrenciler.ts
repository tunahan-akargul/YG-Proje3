import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../db.js'
import { gorunurOgrenciler, kullanici as oturumdaki } from '../auth/yetki.js'
import { gecersizGovde, idOku, prismaKodu, sunucuHatasi } from '../lib/http.js'
import {
  gecerMi,
  hesaplaGno,
  sonNotlar,
  tamamlananAkts,
  ustAktsSiniri,
} from '../rules/hesaplamalar.js'
import type { Donem, KatalogDersi, OgrenciKaydi } from '../rules/tipler.js'

export const ogrencilerRouter = Router()

// Erişim kuralları app.ts'te uygulanır (auth/yetki.ts); burada yalnızca liste ve alan düzeyi kontroller var.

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

// GET /api/ogrenciler — oturumun görebileceği öğrenciler (id sırasıyla)
ogrencilerRouter.get('/', async (_req, res) => {
  try {
    const ogrenciler = await prisma.ogrenci.findMany({
      where: gorunurOgrenciler(oturumdaki(res)),
      select: ogrenciAlanlari,
      orderBy: { id: 'asc' },
    })
    res.json(ogrenciler)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// GET /api/ogrenciler/:id/gecmis — akademik geçmiş, özet (GNO/AKTS/sınır) ve planlanan dersler (FR-03)
ogrencilerRouter.get('/:id/gecmis', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }
  try {
    const ogrenci = await prisma.ogrenci.findUnique({
      where: { id },
      select: {
        id: true,
        takma_ad: true,
        sinif: true,
        hedef: true,
        ilgi_alanlari: true,
        ders_kayitlari: {
          select: {
            id: true,
            harf_notu: true,
            ders: { select: { kod: true, ad: true, akts: true, sinif: true, tur: true } },
            donem: { select: { id: true, kod: true, yil: true, tip: true, sira: true } },
          },
        },
        donem_planlari: {
          select: {
            id: true,
            durum: true,
            guncelleme_zamani: true,
            donem: { select: { id: true, kod: true, yil: true, tip: true, sira: true } },
            detaylar: {
              select: {
                ders: { select: { kod: true, ad: true, akts: true, tur: true } },
              },
            },
          },
        },
      },
    })
    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }

    const donemMap = new Map<string, Donem>()
    const katalogMap = new Map<string, KatalogDersi>()
    const kayitlar: OgrenciKaydi[] = []

    for (const k of ogrenci.ders_kayitlari) {
      if (!donemMap.has(k.donem.kod)) {
        donemMap.set(k.donem.kod, {
          kod: k.donem.kod,
          tip: k.donem.tip,
          sira: k.donem.sira,
        })
      }
      if (!katalogMap.has(k.ders.kod)) {
        katalogMap.set(k.ders.kod, {
          kod: k.ders.kod,
          ad: k.ders.ad,
          akts: k.ders.akts,
          acilma_donemi: 'HER_IKISI',
          onkosullar: [],
          ders_saatleri: [],
        })
      }
      kayitlar.push({
        ders_kodu: k.ders.kod,
        donem_kodu: k.donem.kod,
        harf_notu: k.harf_notu,
      })
    }

    const donemListesi = [...donemMap.values()].sort((a, b) => a.sira - b.sira)
    const katalogListesi = [...katalogMap.values()]
    const sonNotHaritasi = sonNotlar(kayitlar, donemListesi)
    const gno = hesaplaGno(sonNotHaritasi, katalogListesi)
    const tamamlanan = tamamlananAkts(sonNotHaritasi, katalogListesi)
    const maxAkts = ustAktsSiniri(gno)

    // Her dersin en son alındığı dönemin sırası (FR-03.2: son not geçerlidir)
    const sonSira = new Map<string, number>()
    for (const k of ogrenci.ders_kayitlari) {
      const mevcut = sonSira.get(k.ders.kod)
      if (mevcut === undefined || k.donem.sira > mevcut) {
        sonSira.set(k.ders.kod, k.donem.sira)
      }
    }

    const donemGruplari = new Map<
      string,
      {
        donem_kodu: string
        yil: number
        tip: string
        sira: number
        toplam_akts: number
        dersler: Array<{
          ders_kodu: string
          ders_adi: string
          akts: number
          tur: string
          harf_notu: string
          durum: 'GECTI' | 'KALDI'
          son_not_mu: boolean
          gecerli_not: string
          gecerli_durum: 'GECTI' | 'KALDI'
        }>
      }
    >()

    const siraliKayitlar = [...ogrenci.ders_kayitlari].sort(
      (a, b) => a.donem.sira - b.donem.sira || a.ders.kod.localeCompare(b.ders.kod),
    )

    for (const k of siraliKayitlar) {
      let grup = donemGruplari.get(k.donem.kod)
      if (!grup) {
        grup = {
          donem_kodu: k.donem.kod,
          yil: k.donem.yil,
          tip: k.donem.tip,
          sira: k.donem.sira,
          toplam_akts: 0,
          dersler: [],
        }
        donemGruplari.set(k.donem.kod, grup)
      }
      const gecerliNot = sonNotHaritasi.get(k.ders.kod) ?? k.harf_notu
      grup.toplam_akts += k.ders.akts
      grup.dersler.push({
        ders_kodu: k.ders.kod,
        ders_adi: k.ders.ad,
        akts: k.ders.akts,
        tur: k.ders.tur,
        harf_notu: k.harf_notu,
        durum: gecerMi(k.harf_notu) ? 'GECTI' : 'KALDI',
        son_not_mu: sonSira.get(k.ders.kod) === k.donem.sira,
        gecerli_not: gecerliNot,
        gecerli_durum: gecerMi(gecerliNot) ? 'GECTI' : 'KALDI',
      })
    }

    let gecilenSayisi = 0
    let kalinanSayisi = 0
    for (const harf of sonNotHaritasi.values()) {
      if (gecerMi(harf)) gecilenSayisi++
      else kalinanSayisi++
    }

    const planlananDonemler = [...ogrenci.donem_planlari]
      .sort((a, b) => b.donem.sira - a.donem.sira)
      .map((p) => {
        const dersler = [...p.detaylar]
          .map((d) => ({
            kod: d.ders.kod,
            ad: d.ders.ad,
            akts: d.ders.akts,
            tur: d.ders.tur,
          }))
          .sort((a, b) => a.kod.localeCompare(b.kod))
        return {
          plan_id: p.id,
          donem_kodu: p.donem.kod,
          durum: p.durum,
          guncelleme_zamani: p.guncelleme_zamani,
          toplam_akts: dersler.reduce((t, d) => t + d.akts, 0),
          dersler,
        }
      })

    const planlananAkts = planlananDonemler.reduce((t, p) => t + p.toplam_akts, 0)

    res.json({
      ogrenci: {
        id: ogrenci.id,
        takma_ad: ogrenci.takma_ad,
        sinif: ogrenci.sinif,
        hedef: ogrenci.hedef,
        ilgi_alanlari: ogrenci.ilgi_alanlari,
      },
      ozet: {
        gno,
        tamamlanan_akts: tamamlanan,
        max_akts: maxAkts,
        planlanan_akts: planlananAkts,
        toplam_ders_sayisi: sonNotHaritasi.size,
        gecilen_ders_sayisi: gecilenSayisi,
        kalinan_ders_sayisi: kalinanSayisi,
      },
      donemler: [...donemGruplari.values()].sort((a, b) => a.sira - b.sira),
      planlanan_donemler: planlananDonemler,
    })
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

  // Danışman ataması erişim yetkisi verir; öğrenci kendi danışmanını değiştiremez.
  if (govde.data.danisman_id !== undefined && oturumdaki(res).rol !== 'YONETICI') {
    res.status(403).json({ error: 'Danışman ataması yalnızca yönetici tarafından değiştirilebilir.' })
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
