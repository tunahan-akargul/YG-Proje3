import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { kontrolEt } from '../rules/index.js'
import { donemEslestir, katalogEslestir, kayitEslestir } from '../rules/dbEslestirme.js'
import { ogrenciYetkisi } from '../auth/yetki.js'
import { gecersizGovde, idOku, sunucuHatasi } from '../lib/http.js'

export const planlarRouter = Router()

// Öğrenci id'si URL yolunda olmadığı için yetki her uçta ogrenciYetkisi ile denetlenir (FR-11.2).

// Bir dönemde makul ders sayısının çok üstünde, ama istek boyutunu/işlem yükünü sınırlayan
// bir üst sınır (DoS önlemi). Gerçek AKTS sınırını KR-02 uygular, burası yalnızca güvenlik tavanıdır.
const EN_FAZLA_DERS_KODU = 20
// PostgreSQL INTEGER üst sınırı; aşan değer Prisma'da sorgu hatası (500) yerine 400 olsun.
const PG_INTEGER_MAX = 2_147_483_647

// Ders kodu biçimi (BIL304 gibi) bilerek KATALOG kalıbına bağlanmaz: uydurma kodlar
// (AI halüsinasyonu, ör. BIL999) şemadan geçip kural motorunda KR-08 ile yakalanmalı. Yalnızca
// harf/rakam kabul edilir; kontrol karakterleri ve uzun girdiler burada kesilir.
// Küçük harfli kod ('bil304') BİLİNÇLİ olarak dönüştürülmez: katalogda olmadığı için KR-08'e düşer.
const govdeSemasi = z.object({
  ogrenci_id: z.number().int().positive().max(PG_INTEGER_MAX),
  donem_kodu: z.string().regex(/^[0-9]{4}-(GUZ|BAHAR)$/),
  ders_kodlari: z.array(z.string().regex(/^[A-Za-z0-9]{1,10}$/)).max(EN_FAZLA_DERS_KODU),
})

const planKayitSemasi = govdeSemasi.extend({
  durum: z.enum(['TASLAK', 'KESINLESTIRILDI']).default('TASLAK'),
  kaynak_oneri_id: z.number().int().positive().max(PG_INTEGER_MAX).nullable().optional(),
})

const donemKoduSemasi = z.string().regex(/^[0-9]{4}-(GUZ|BAHAR)$/)

function saatBicimle(d: Date): string {
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

async function kuralVerisiGetir(ogrenci_id: number) {
  return Promise.all([
    prisma.ogrenci.findUnique({
      where: { id: ogrenci_id },
      select: {
        id: true,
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
        acilma_donemi: true,
        min_tamamlanan_akts: true,
        onkosullar: { select: { onkosul: { select: { kod: true } } } },
        ders_saatleri: { select: { gun: true, baslangic: true, bitis: true } },
      },
    }),
    prisma.donem.findMany({
      select: { id: true, kod: true, tip: true, sira: true },
      orderBy: { sira: 'asc' },
    }),
  ])
}

// GET /api/planlar/katalog — planlama ekranı için salt-okunur ders kataloğu
planlarRouter.get('/katalog', async (_req, res) => {
  try {
    const dersler = await prisma.ders.findMany({
      select: {
        id: true,
        kod: true,
        ad: true,
        akts: true,
        sinif: true,
        acilma_donemi: true,
        tur: true,
        min_tamamlanan_akts: true,
        etiketler: true,
        onkosullar: { select: { onkosul: { select: { kod: true } } } },
        ders_saatleri: { select: { gun: true, baslangic: true, bitis: true } },
      },
      orderBy: [{ sinif: 'asc' }, { kod: 'asc' }],
    })
    res.json(
      dersler.map((d) => ({
        id: d.id,
        kod: d.kod,
        ad: d.ad,
        akts: d.akts,
        sinif: d.sinif,
        acilma_donemi: d.acilma_donemi,
        tur: d.tur,
        min_tamamlanan_akts: d.min_tamamlanan_akts,
        etiketler: d.etiketler,
        onkosullar: d.onkosullar.map((o) => o.onkosul.kod),
        ders_saatleri: d.ders_saatleri.map((s) => ({
          gun: s.gun,
          baslangic: saatBicimle(s.baslangic),
          bitis: saatBicimle(s.bitis),
        })),
      })),
    )
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// GET /api/planlar?ogrenci_id=1&donem_kodu=2027-BAHAR — kayıtlı dönem planını geri yükler (AC-01)
planlarRouter.get('/', async (req, res) => {
  const ogrenci_id = idOku(typeof req.query.ogrenci_id === 'string' ? req.query.ogrenci_id : undefined)
  const donemSonuc = donemKoduSemasi.safeParse(req.query.donem_kodu)
  if (ogrenci_id === null || !donemSonuc.success) {
    res.status(400).json({ error: 'Geçerli ogrenci_id ve donem_kodu sorgu parametreleri gereklidir.' })
    return
  }
  const donem_kodu = donemSonuc.data

  try {
    if (!(await ogrenciYetkisi(res, ogrenci_id, 'oku'))) return
    const [ogrenci, dersler, donemler] = await kuralVerisiGetir(ogrenci_id)
    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    const donem = donemler.find((d) => d.kod === donem_kodu)
    if (!donem) {
      res.status(400).json({ error: `Bilinmeyen dönem kodu: ${donem_kodu}` })
      return
    }

    const plan = await prisma.donemPlani.findUnique({
      where: { ogrenci_id_donem_id: { ogrenci_id, donem_id: donem.id } },
      select: {
        id: true,
        ogrenci_id: true,
        donem_id: true,
        durum: true,
        kaynak_oneri_id: true,
        guncelleme_zamani: true,
        detaylar: {
          select: { ders: { select: { kod: true } } },
        },
      },
    })

    const ders_kodlari = plan ? plan.detaylar.map((d) => d.ders.kod).sort() : []
    const kontrol = kontrolEt({
      ogrenci_kayitlari: kayitEslestir(ogrenci.ders_kayitlari),
      katalog: katalogEslestir(dersler),
      donemler: donemEslestir(donemler),
      donem_kodu,
      plan_ders_kodlari: ders_kodlari,
    })

    if (!plan) {
      res.json({ plan: null, kontrol })
      return
    }

    res.json({
      plan: {
        id: plan.id,
        ogrenci_id: plan.ogrenci_id,
        donem_id: plan.donem_id,
        donem_kodu,
        durum: plan.durum,
        kaynak_oneri_id: plan.kaynak_oneri_id,
        guncelleme_zamani: plan.guncelleme_zamani,
        ders_kodlari,
        kontrol,
      },
      kontrol,
    })
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// PUT /api/planlar — dönem planı oluşturur veya günceller; ENGEL varken KESINLESTIRILDI → 422 (FR-04.2)
planlarRouter.put('/', async (req, res) => {
  const govde = planKayitSemasi.safeParse(req.body)
  if (!govde.success) {
    gecersizGovde(res, govde.error)
    return
  }
  const { ogrenci_id, donem_kodu, ders_kodlari, durum, kaynak_oneri_id } = govde.data

  try {
    if (!(await ogrenciYetkisi(res, ogrenci_id, 'yaz'))) return
    const [ogrenci, dersler, donemler] = await kuralVerisiGetir(ogrenci_id)
    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    const donem = donemler.find((d) => d.kod === donem_kodu)
    if (!donem) {
      res.status(400).json({ error: `Bilinmeyen dönem kodu: ${donem_kodu}` })
      return
    }

    const kontrol = kontrolEt({
      ogrenci_kayitlari: kayitEslestir(ogrenci.ders_kayitlari),
      katalog: katalogEslestir(dersler),
      donemler: donemEslestir(donemler),
      donem_kodu,
      plan_ders_kodlari: ders_kodlari,
    })

    if (durum === 'KESINLESTIRILDI' && !kontrol.kesinlestirilebilir) {
      res.status(422).json({
        error: 'ENGEL seviyesinde kural ihlali varken plan kesinleştirilemez.',
        kontrol,
      })
      return
    }

    const benzersizKodlar = [...new Set(ders_kodlari)]
    const dersIdHaritasi = new Map(dersler.map((d) => [d.kod, d.id]))
    const bilinmeyenKodlar = benzersizKodlar.filter((k) => !dersIdHaritasi.has(k))
    if (bilinmeyenKodlar.length > 0) {
      res.status(400).json({
        error: `Katalogda bulunmayan ders kodları kaydedilemez: ${bilinmeyenKodlar.join(', ')}`,
      })
      return
    }

    // Plan yalnızca aynı öğrencinin aynı döneme ait önerisine bağlanabilir (FR-04.4, ER §5).
    if (typeof kaynak_oneri_id === 'number') {
      const oneri = await prisma.aiOneri.findUnique({
        where: { id: kaynak_oneri_id },
        select: { ogrenci_id: true, donem_id: true },
      })
      if (oneri?.ogrenci_id !== ogrenci_id || oneri.donem_id !== donem.id) {
        res.status(400).json({ error: 'Kaynak öneri bu öğrenciye ve döneme ait değil.' })
        return
      }
    }

    const kayitliPlan = await prisma.$transaction(async (tx) => {
      const plan = await tx.donemPlani.upsert({
        where: { ogrenci_id_donem_id: { ogrenci_id, donem_id: donem.id } },
        update: {
          durum,
          ...(kaynak_oneri_id !== undefined ? { kaynak_oneri_id } : {}),
        },
        create: {
          ogrenci_id,
          donem_id: donem.id,
          durum,
          kaynak_oneri_id: kaynak_oneri_id ?? null,
        },
      })

      await tx.donemPlaniDetay.deleteMany({ where: { plan_id: plan.id } })
      if (benzersizKodlar.length > 0) {
        await tx.donemPlaniDetay.createMany({
          data: benzersizKodlar.map((kod) => ({
            plan_id: plan.id,
            ders_id: dersIdHaritasi.get(kod)!,
          })),
        })
      }

      return plan
    })

    res.json({
      id: kayitliPlan.id,
      ogrenci_id: kayitliPlan.ogrenci_id,
      donem_id: kayitliPlan.donem_id,
      donem_kodu,
      durum: kayitliPlan.durum,
      kaynak_oneri_id: kayitliPlan.kaynak_oneri_id,
      guncelleme_zamani: kayitliPlan.guncelleme_zamani,
      ders_kodlari: benzersizKodlar.sort(),
      kontrol,
    })
  } catch (err) {
    sunucuHatasi(res, err)
  }
})

// POST /api/planlar/dogrula — AI çağırmaz (FR-05.2/FR-05.4); yalnızca deterministik motor.
planlarRouter.post('/dogrula', async (req, res) => {
  const govde = govdeSemasi.safeParse(req.body)
  if (!govde.success) {
    res.status(400).json({
      error: 'Geçersiz istek gövdesi.',
      ayrintilar: govde.error.issues.map((i) => ({ yol: i.path.join('.'), mesaj: i.message })),
    })
    return
  }
  const { ogrenci_id, donem_kodu, ders_kodlari } = govde.data

  try {
    // Plan kaydetmez, yalnızca denetler; bu yüzden okuma yetkisi yeterlidir.
    if (!(await ogrenciYetkisi(res, ogrenci_id, 'oku'))) return
    const [ogrenci, dersler, donemler] = await kuralVerisiGetir(ogrenci_id)

    if (!ogrenci) {
      res.status(404).json({ error: 'Öğrenci bulunamadı.' })
      return
    }
    if (!donemler.some((d) => d.kod === donem_kodu)) {
      res.status(400).json({ error: `Bilinmeyen dönem kodu: ${donem_kodu}` })
      return
    }

    const sonuc = kontrolEt({
      ogrenci_kayitlari: kayitEslestir(ogrenci.ders_kayitlari),
      katalog: katalogEslestir(dersler),
      donemler: donemEslestir(donemler),
      donem_kodu,
      plan_ders_kodlari: ders_kodlari,
    })
    res.json(sonuc)
  } catch (err) {
    // İç ayrıntı istemciye sızdırılmaz (NFR-11); tam hata yalnızca sunucu günlüğüne yazılır.
    console.error(err)
    res.status(500).json({ error: 'Sunucu hatası' })
  }
})
