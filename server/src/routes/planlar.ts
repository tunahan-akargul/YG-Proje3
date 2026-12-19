import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { kontrolEt } from '../rules/index.js'
import { donemEslestir, katalogEslestir, kayitEslestir } from '../rules/dbEslestirme.js'

export const planlarRouter = Router()

// NOT: Kimlik doğrulama/yetkilendirme (öğrenci yalnız kendi planını doğrulayabilir) bu
// issue'nun kapsamı dışındadır; FR-11 / P3-20 ile eklenecek. O zamana kadar uç korumasızdır.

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
    // Sorgular sabit sayıda (N+1 yok): öğrenci+kayıtlar, katalog, dönemler.
    const [ogrenci, dersler, donemler] = await Promise.all([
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
