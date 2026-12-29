import { Router } from 'express'
import { kullanici } from '../auth/yetki.js'
import { prisma } from '../db.js'
import { idOku, sunucuHatasi } from '../lib/http.js'
import {
  donemEslestir,
  hesaplaGno,
  katalogEslestir,
  kayitEslestir,
  kontrolEt,
  sonNotlar,
  type DbDers,
  type DbDonem,
  type DbKayit,
} from '../rules/index.js'

export const danismanlarRouter = Router()

const danismanAlanlari = { id: true, takma_ad: true } as const

const izlemeAlanlari = {
  id: true,
  takma_ad: true,
  sinif: true,
  ders_kayitlari: {
    select: {
      harf_notu: true,
      ders: { select: { kod: true } },
      donem: { select: { kod: true } },
    },
  },
  donem_planlari: {
    select: {
      id: true,
      durum: true,
      guncelleme_zamani: true,
      donem: { select: { kod: true, sira: true } },
      detaylar: {
        select: { ders: { select: { kod: true, ad: true, akts: true, tur: true } } },
      },
    },
  },
} as const

const oneriAlanlari = {
  id: true,
  durum: true,
  hata_kodu: true,
  genel_gerekce: true,
  belirsizlik: true,
  belirsizlik_nedeni: true,
  uyarilar: true,
  model_adi: true,
  model_surumu: true,
  prompt_surumu: true,
  olusturma_zamani: true,
  karar_zamani: true,
  donem: { select: { kod: true } },
  detaylar: {
    orderBy: { oncelik: 'asc' },
    select: {
      id: true,
      onerilen_kod: true,
      oncelik: true,
      gerekce: true,
      kullanilan_girdiler: true,
      kural_durumu: true,
      kural_ihlalleri: true,
      kullanici_karari: true,
      ders: { select: { ad: true, akts: true } },
    },
  },
} as const

interface IzlenenOgrenci {
  ders_kayitlari: DbKayit[]
  donem_planlari: {
    id: number
    durum: string
    guncelleme_zamani: Date
    donem: { kod: string; sira: number }
    detaylar: { ders: { kod: string; ad: string; akts: number; tur: string } }[]
  }[]
}

function kuralVerisiGetir() {
  return Promise.all([
    prisma.ders.findMany({
      select: {
        kod: true,
        ad: true,
        akts: true,
        acilma_donemi: true,
        min_tamamlanan_akts: true,
        onkosullar: { select: { onkosul: { select: { kod: true } } } },
        ders_saatleri: { select: { gun: true, baslangic: true, bitis: true } },
      },
    }),
    prisma.donem.findMany({
      select: { kod: true, tip: true, sira: true },
      orderBy: { sira: 'asc' },
    }),
  ])
}

function aktifPlanSec(planlar: IzlenenOgrenci['donem_planlari'], donemler: DbDonem[]) {
  const planlamaDonemi = process.env['PLANLAMA_DONEMI']
  if (!planlamaDonemi) return [...planlar].sort((a, b) => b.donem.sira - a.donem.sira)[0]
  if (!donemler.some((d) => d.kod === planlamaDonemi)) {
    throw new Error(`PLANLAMA_DONEMI bilinmeyen bir dönem: ${planlamaDonemi}`)
  }
  return planlar.find((p) => p.donem.kod === planlamaDonemi)
}

function durumHesapla(ogrenci: IzlenenOgrenci, dersler: DbDers[], dbDonemler: DbDonem[]) {
  const katalog = katalogEslestir(dersler)
  const donemler = donemEslestir(dbDonemler)
  const ogrenci_kayitlari = kayitEslestir(ogrenci.ders_kayitlari)
  const gno = hesaplaGno(sonNotlar(ogrenci_kayitlari, donemler), katalog)

  const plan = aktifPlanSec(ogrenci.donem_planlari, dbDonemler)
  if (!plan) return { gno, aktif_plan: null }

  const planDersleri = plan.detaylar
    .map((d) => d.ders)
    .sort((a, b) => a.kod.localeCompare(b.kod))
  return {
    gno,
    aktif_plan: {
      id: plan.id,
      donem_kodu: plan.donem.kod,
      durum: plan.durum,
      guncelleme_zamani: plan.guncelleme_zamani,
      dersler: planDersleri,
      kontrol: kontrolEt({
        ogrenci_kayitlari,
        katalog,
        donemler,
        donem_kodu: plan.donem.kod,
        plan_ders_kodlari: planDersleri.map((d) => d.kod),
      }),
    },
  }
}

// Danışman yalnızca kendisini görür; ekran listedeki ilk kaydı seçtiği için kendi öğrencileri açılır.
danismanlarRouter.get('/', async (_req, res) => {
  const k = kullanici(res)
  try {
    res.json(
      await prisma.danisman.findMany({
        where: k.rol === 'YONETICI' ? {} : { id: k.danisman_id ?? -1 },
        select: danismanAlanlari,
        orderBy: { id: 'asc' },
      }),
    )
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

danismanlarRouter.get('/:id/ogrenciler', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz danışman id.' })
    return
  }
  try {
    const danisman = await prisma.danisman.findUnique({ where: { id }, select: danismanAlanlari })
    if (!danisman) {
      res.status(404).json({ error: 'Danışman bulunamadı.' })
      return
    }
    const [ogrenciler, [dersler, donemler]] = await Promise.all([
      prisma.ogrenci.findMany({ where: { danisman_id: id }, select: izlemeAlanlari }),
      kuralVerisiGetir(),
    ])

    const satirlar = ogrenciler.map((o) => {
      const { gno, aktif_plan } = durumHesapla(o, dersler, donemler)
      return {
        id: o.id,
        takma_ad: o.takma_ad,
        sinif: o.sinif,
        gno,
        aktif_plan: aktif_plan && {
          id: aktif_plan.id,
          donem_kodu: aktif_plan.donem_kodu,
          durum: aktif_plan.durum,
        },
        engel_sayisi:
          aktif_plan && aktif_plan.kontrol.ihlaller.filter((i) => i.seviye === 'ENGEL').length,
      }
    })
    satirlar.sort(
      (a, b) =>
        (b.engel_sayisi ?? 0) - (a.engel_sayisi ?? 0) || a.takma_ad.localeCompare(b.takma_ad),
    )
    res.json({ danisman, ogrenciler: satirlar })
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

danismanlarRouter.get('/:id/ogrenciler/:ogrenciId', async (req, res) => {
  const id = idOku(req.params.id)
  const ogrenciId = idOku(req.params.ogrenciId)
  if (id === null || ogrenciId === null) {
    res.status(400).json({ error: 'Geçersiz danışman veya öğrenci id.' })
    return
  }
  try {
    const atama = await prisma.ogrenci.findUnique({
      where: { id: ogrenciId },
      select: { danisman_id: true },
    })
    if (!atama) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    if (atama.danisman_id !== id) {
      res.status(403).json({ error: 'Bu öğrenci size atanmamış.' })
      return
    }

    const [ogrenci, oneriler, [dersler, donemler]] = await Promise.all([
      prisma.ogrenci.findUniqueOrThrow({
        where: { id: ogrenciId },
        select: { ...izlemeAlanlari, hedef: true, ilgi_alanlari: true },
      }),
      prisma.aiOneri.findMany({
        where: { ogrenci_id: ogrenciId },
        select: oneriAlanlari,
        orderBy: [{ olusturma_zamani: 'desc' }, { id: 'desc' }],
      }),
      kuralVerisiGetir(),
    ])

    res.json({
      ogrenci: {
        id: ogrenci.id,
        takma_ad: ogrenci.takma_ad,
        sinif: ogrenci.sinif,
        hedef: ogrenci.hedef,
        ilgi_alanlari: ogrenci.ilgi_alanlari,
      },
      ...durumHesapla(ogrenci, dersler, donemler),
      oneriler: oneriler.map(({ donem, detaylar, ...oneri }) => ({
        ...oneri,
        donem_kodu: donem.kod,
        detaylar: detaylar.map(({ ders, ...detay }) => ({
          ...detay,
          ders_adi: ders?.ad ?? null,
          akts: ders?.akts ?? null,
        })),
      })),
    })
  } catch (err) {
    sunucuHatasi(res, err)
  }
})
