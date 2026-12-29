// AI önerilerinin saklanması ve okunması (FR-08, NFR-10).
// Ham prompt ve ham yanıt saklanmaz; yalnızca doğrulanmış öneri ve girdinin özeti yazılır (FR-08.2).
import { prisma } from '../db.js'
import type { Ihlal } from '../rules/index.js'
import type { AiGirdisi } from './girdi.js'
import type { SaglayiciHataKodu } from './hatalar.js'
import type { UretilenOneri } from './oneriServisi.js'
import { PROMPT_SURUMU } from './prompt.js'

export const TAVSIYE_ETIKETI =
  'AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez.'

const oneriAlanlari = {
  id: true,
  ogrenci_id: true,
  durum: true,
  hata_kodu: true,
  genel_gerekce: true,
  belirsizlik: true,
  belirsizlik_nedeni: true,
  uyarilar: true,
  ogrenme_onerileri: true,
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

const satirGetir = (id: number) =>
  prisma.aiOneri.findUniqueOrThrow({ where: { id }, select: oneriAlanlari })
type OneriSatiri = Awaited<ReturnType<typeof satirGetir>>

/** AKTS aşımı (KR-02) veya çakışma (KR-04) uyarısı varsa "tümünü kabul" kapalıdır (D-5, D-6). */
export function tumuKabulEdilebilirMi(
  detaylar: { kural_durumu: string; kural_ihlalleri: unknown }[],
): boolean {
  const eklenebilir = detaylar.filter((d) => d.kural_durumu !== 'ENGEL')
  return (
    eklenebilir.length > 0 &&
    !eklenebilir.some((d) =>
      (d.kural_ihlalleri as Ihlal[]).some((i) => i.kural === 'KR-02' || i.kural === 'KR-04'),
    )
  )
}

function yanitaCevir({ donem, detaylar, ...oneri }: OneriSatiri) {
  return {
    ...oneri,
    donem_kodu: donem.kod,
    tavsiye_etiketi: TAVSIYE_ETIKETI,
    tumunu_kabul_edilebilir: tumuKabulEdilebilirMi(detaylar),
    detaylar: detaylar.map(({ ders, ...d }) => ({ ...d, ders_adi: ders?.ad, akts: ders?.akts })),
  }
}

export interface KayitBilgisi {
  ogrenci_id: number
  donem_id: number
  plan_id: number | null
  girdi: AiGirdisi
  /** Ders kodu → ders id. */
  ders_idleri: Map<string, number>
}

const ortakAlanlar = ({ ogrenci_id, donem_id, plan_id, girdi }: KayitBilgisi) => ({
  ogrenci_id,
  donem_id,
  plan_id,
  // AI'a giden asgari girdinin özeti: maskelenmiş hedef; kimlik, takma ad ve not yok (ER §4.11).
  girdi_ozeti: {
    hedef: girdi.hedef,
    aday_kodlar: girdi.aday_dersler.map((d) => d.kod),
    max_akts: girdi.kisitlar.max_akts,
  },
})

export async function oneriyiKaydet(bilgi: KayitBilgisi, oneri: UretilenOneri) {
  const satir = await prisma.aiOneri.create({
    data: {
      ...ortakAlanlar(bilgi),
      durum: oneri.durum,
      genel_gerekce: oneri.genel_gerekce,
      belirsizlik: oneri.belirsizlik,
      belirsizlik_nedeni: oneri.belirsizlik_nedeni,
      uyarilar: oneri.uyarilar,
      ogrenme_onerileri: oneri.ogrenme_onerileri,
      model_adi: oneri.model_adi,
      model_surumu: oneri.model_surumu,
      prompt_surumu: oneri.prompt_surumu,
      detaylar: {
        create: oneri.detaylar.map((d) => ({
          ders_id: bilgi.ders_idleri.get(d.onerilen_kod) ?? null,
          onerilen_kod: d.onerilen_kod,
          oncelik: d.oncelik,
          gerekce: d.gerekce,
          kullanilan_girdiler: d.kullanilan_girdiler,
          kural_durumu: d.kural_durumu,
          kural_ihlalleri: d.kural_ihlalleri.map((i) => ({ ...i })),
        })),
      },
    },
    select: oneriAlanlari,
  })
  return yanitaCevir(satir)
}

/** Başarısız istek de kaydedilir; yalnızca hata kodu yazılır, sağlayıcı ayrıntısı yazılmaz (FR-08.3). */
export async function hatayiKaydet(
  bilgi: KayitBilgisi,
  hata_kodu: SaglayiciHataKodu,
  model: string,
): Promise<void> {
  await prisma.aiOneri.create({
    data: {
      ...ortakAlanlar(bilgi),
      durum: 'HATA',
      hata_kodu,
      model_adi: model,
      model_surumu: model,
      prompt_surumu: PROMPT_SURUMU,
    },
  })
}

export async function gecmisiGetir(ogrenci_id: number) {
  const satirlar = await prisma.aiOneri.findMany({
    where: { ogrenci_id },
    select: oneriAlanlari,
    orderBy: [{ olusturma_zamani: 'desc' }, { id: 'desc' }],
    take: 50,
  })
  return satirlar.map(yanitaCevir)
}

export type Karar = 'KABUL' | 'RET' | 'DUZENLENDI'

/** Kararı yazar. Öneri bu arada karara bağlandıysa hiçbir şeyi değiştirmez ve null döner. */
export async function karariKaydet(id: number, durum: Karar, kabulKodlari: string[]) {
  const yazildi = await prisma.$transaction(async (tx) => {
    const { count } = await tx.aiOneri.updateMany({
      where: { id, durum: 'BEKLIYOR' },
      data: { durum, karar_zamani: new Date() },
    })
    if (count === 0) return false
    await tx.aiOneriDetay.updateMany({
      where: { oneri_id: id },
      data: { kullanici_karari: 'RET' },
    })
    await tx.aiOneriDetay.updateMany({
      where: { oneri_id: id, onerilen_kod: { in: kabulKodlari } },
      data: { kullanici_karari: 'KABUL' },
    })
    return true
  })
  return yazildi ? yanitaCevir(await satirGetir(id)) : null
}
