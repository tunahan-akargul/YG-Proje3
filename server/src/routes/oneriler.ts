import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { AI_HATALARI, AiHatasi } from '../ai/hatalar.js'
import { hakKullan, tekIstekle } from '../ai/istekSiniri.js'
import { oneriUret } from '../ai/oneriServisi.js'
import { saglayiciSec } from '../ai/saglayici.js'
import { ogrenciYetkisi } from '../auth/yetki.js'
import { gecersizGovde, sunucuHatasi } from '../lib/http.js'
import { donemEslestir, katalogEslestir, kayitEslestir } from '../rules/index.js'

export const onerilerRouter = Router()

const TAVSIYE_ETIKETI = 'AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez.'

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
      select: { kod: true, tip: true, sira: true },
      orderBy: { sira: 'asc' },
    }),
    prisma.donemPlani.findFirst({
      where: { ogrenci_id, donem: { kod: donem_kodu } },
      select: { detaylar: { select: { ders: { select: { kod: true } } } } },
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
      if (!donemler.some((d) => d.kod === donem_kodu)) {
        res.status(400).json({ error: `Bilinmeyen dönem kodu: ${donem_kodu}` })
        return
      }

      const oneri = await oneriUret(
        saglayici,
        {
          hedef: ogrenci.hedef,
          ilgi_alanlari: ogrenci.ilgi_alanlari,
          sinif: ogrenci.sinif,
          ders_bilgisi: new Map(
            dersler.map((d) => [d.kod, { tur: d.tur, etiketler: d.etiketler }]),
          ),
          baglam: {
            ogrenci_kayitlari: kayitEslestir(ogrenci.ders_kayitlari),
            katalog: katalogEslestir(dersler),
            donemler: donemEslestir(donemler),
            donem_kodu,
            mevcut_plan_kodlari: (plan?.detaylar ?? []).map((d) => d.ders.kod).sort(),
          },
        },
        () => hakKullan(ogrenci_id),
      )

      res.json({
        // Öneri henüz saklanmıyor; id kayıt eklenince (#34) dolacak.
        id: null,
        ogrenci_id,
        donem_kodu,
        ...oneri,
        olusturma_zamani: new Date().toISOString(),
        tavsiye_etiketi: TAVSIYE_ETIKETI,
      })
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
