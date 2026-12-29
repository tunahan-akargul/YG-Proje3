import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { aiGirdisiOlustur } from '../ai/girdi.js'
import { AI_HATALARI, AiHatasi, saglayiciHatasiMi } from '../ai/hatalar.js'
import { gunlukSiniriDenetle, tekIstekle } from '../ai/istekSiniri.js'
import {
  gecmisiGetir,
  hatayiKaydet,
  karariKaydet,
  oneriyiKaydet,
  TAVSIYE_ETIKETI,
  tumuKabulEdilebilirMi,
  type KayitBilgisi,
} from '../ai/oneriKaydi.js'
import { adaysizSonuc, oneriUret } from '../ai/oneriServisi.js'
import { saglayiciSec } from '../ai/saglayici.js'
import { ogrenciYetkisi } from '../auth/yetki.js'
import { gecersizGovde, idOku, sunucuHatasi } from '../lib/http.js'
import { donemEslestir, katalogEslestir, kayitEslestir } from '../rules/index.js'

export const onerilerRouter = Router()

const istekSemasi = z.object({
  ogrenci_id: z.number().int().positive().max(2_147_483_647),
  donem_kodu: z.string().regex(/^[0-9]{4}-(GUZ|BAHAR)$/),
})

async function veriGetir(ogrenci_id: number, donem_kodu: string) {
  return Promise.all([
    // takma_ad bilerek seçilmez: AI akışına hiç girmeyen veri yanlışlıkla da gönderilemez.
    prisma.ogrenci.findUnique({
      where: { id: ogrenci_id },
      select: {
        sinif: true,
        hedef: true,
        ilgi_alanlari: true,
        ders_kayitlari: {
          select: {
            harf_notu: true,
            ders: { select: { kod: true } },
            donem: { select: { kod: true } },
          },
        },
      },
    }),
    prisma.ders.findMany({
      select: {
        id: true,
        kod: true,
        ad: true,
        akts: true,
        tur: true,
        etiketler: true,
        acilma_donemi: true,
        min_tamamlanan_akts: true,
        onkosullar: { select: { onkosul: { select: { kod: true } } } },
        ders_saatleri: { select: { gun: true, baslangic: true, bitis: true } },
      },
      orderBy: { kod: 'asc' },
    }),
    prisma.donem.findMany({
      select: { id: true, kod: true, tip: true, sira: true },
      orderBy: { sira: 'asc' },
    }),
    prisma.donemPlani.findFirst({
      where: { ogrenci_id, donem: { kod: donem_kodu } },
      select: { id: true, detaylar: { select: { ders: { select: { kod: true } } } } },
    }),
  ])
}

// POST /api/oneriler — seçilen dönem için AI ders önerisi üretir (FR-06).
onerilerRouter.post('/', async (req, res) => {
  const govde = istekSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  const { ogrenci_id, donem_kodu } = govde.data

  try {
    if (!(await ogrenciYetkisi(res, ogrenci_id, 'yaz'))) return
    const saglayici = saglayiciSec()
    if (!saglayici) throw new AiHatasi('AI_KAPALI')

    await tekIstekle(ogrenci_id, async () => {
      const [ogrenci, dersler, donemler, plan] = await veriGetir(ogrenci_id, donem_kodu)
      if (!ogrenci) {
        res.status(404).json({ error: 'Öğrenci bulunamadı.' })
        return
      }
      const donem = donemler.find((d) => d.kod === donem_kodu)
      if (!donem) {
        res.status(400).json({ error: `Bilinmeyen dönem kodu: ${donem_kodu}` })
        return
      }

      const baglam = {
        ogrenci_kayitlari: kayitEslestir(ogrenci.ders_kayitlari),
        katalog: katalogEslestir(dersler),
        donemler: donemEslestir(donemler),
        donem_kodu,
        mevcut_plan_kodlari: (plan?.detaylar ?? []).map((d) => d.ders.kod).sort(),
      }
      const girdi = aiGirdisiOlustur({
        hedef: ogrenci.hedef,
        ilgi_alanlari: ogrenci.ilgi_alanlari,
        sinif: ogrenci.sinif,
        ders_bilgisi: new Map(dersler.map((d) => [d.kod, { tur: d.tur, etiketler: d.etiketler }])),
        baglam,
      })

      if (girdi.aday_dersler.length === 0) {
        res.json({
          id: null,
          ogrenci_id,
          donem_kodu,
          ...adaysizSonuc(saglayici.model_adi, baglam),
          olusturma_zamani: new Date().toISOString(),
          tavsiye_etiketi: TAVSIYE_ETIKETI,
        })
        return
      }

      await gunlukSiniriDenetle(ogrenci_id)
      const bilgi: KayitBilgisi = {
        ogrenci_id,
        donem_id: donem.id,
        plan_id: plan?.id ?? null,
        girdi,
        ders_idleri: new Map(dersler.map((d) => [d.kod, d.id])),
      }
      try {
        const oneri = await oneriUret(saglayici, girdi, baglam)
        const kayit = await oneriyiKaydet(bilgi, oneri)
        res.json({
          ...kayit,
          kontrol: oneri.kontrol,
          tumunu_kabul_edilebilir: oneri.tumunu_kabul_edilebilir,
        })
      } catch (err) {
        if (err instanceof AiHatasi && saglayiciHatasiMi(err.kod)) {
          await hatayiKaydet(bilgi, err.kod, saglayici.model_adi)
        }
        throw err
      }
    })
  } catch (err) {
    if (err instanceof AiHatasi) {
      const { durum, mesaj } = AI_HATALARI[err.kod]
      res.status(durum).json({ error: mesaj, hata_kodu: err.kod })
      return
    }
    sunucuHatasi(res, err)
  }
})

const kararSemasi = z.object({
  durum: z.enum(['KABUL', 'RET', 'DUZENLENDI']),
  ogeler: z
    .array(
      z.object({
        onerilen_kod: z.string().regex(/^[A-Z]{3}[0-9]{3}$/),
        kullanici_karari: z.enum(['KABUL', 'RET']),
      }),
    )
    .max(8)
    .default([]),
})

// PATCH /api/oneriler/:id/karar — öğrencinin kabul, ret veya düzenleme kararı (FR-07.3, FR-08).
onerilerRouter.patch('/:id/karar', async (req, res) => {
  const id = idOku(req.params.id)
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz öneri id.' })
    return
  }
  const govde = kararSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  const { durum, ogeler } = govde.data

  try {
    const oneri = await prisma.aiOneri.findUnique({
      where: { id },
      select: {
        ogrenci_id: true,
        durum: true,
        detaylar: { select: { onerilen_kod: true, kural_durumu: true, kural_ihlalleri: true } },
      },
    })
    if (!oneri) {
      res.status(404).json({ error: 'Öneri bulunamadı.' })
      return
    }
    if (!(await ogrenciYetkisi(res, oneri.ogrenci_id, 'yaz'))) return
    if (oneri.durum !== 'BEKLIYOR') {
      res.status(409).json({ error: 'Bu öneri için karar verilemez veya karar zaten verilmiş.' })
      return
    }

    const eklenebilir = oneri.detaylar
      .filter((d) => d.kural_durumu !== 'ENGEL')
      .map((d) => d.onerilen_kod)
    let kabul: string[] = []
    if (durum === 'KABUL') {
      if (!tumuKabulEdilebilirMi(oneri.detaylar)) {
        res.status(422).json({
          error: 'Öneriler birlikte AKTS sınırını aşıyor veya çakışıyor; dersleri tek tek seçin.',
        })
        return
      }
      kabul = eklenebilir
    } else if (durum === 'DUZENLENDI') {
      kabul = ogeler.filter((o) => o.kullanici_karari === 'KABUL').map((o) => o.onerilen_kod)
      // İstemci kilidi atlansa bile kural ihlali olan veya öneride olmayan ders kabul edilemez (AC-05).
      const gecersiz = kabul.filter((k) => !eklenebilir.includes(k))
      if (kabul.length === 0 || gecersiz.length > 0) {
        res.status(422).json({
          error: gecersiz.length
            ? `Bu dersler kabul edilemez: ${gecersiz.join(', ')}`
            : 'En az bir ders seçilmelidir.',
        })
        return
      }
    }

    const sonuc = await karariKaydet(id, durum, kabul)
    if (!sonuc) {
      res.status(409).json({ error: 'Bu öneri için karar zaten verilmiş.' })
      return
    }
    res.json(sonuc)
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

/** GET /api/ogrenciler/:id/oneriler — öneri geçmişi, yeniden eskiye (AC-07). Yetki app.ts'te. */
export const oneriGecmisi: RequestHandler = async (req, res) => {
  try {
    res.json(await gecmisiGetir(idOku(req.params['id'])!))
  } catch (err) {
    sunucuHatasi(res, err)
  }
}
