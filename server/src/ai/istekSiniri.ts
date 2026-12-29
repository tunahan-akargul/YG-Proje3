// Öğrenci başına günlük istek sınırı ve tek eş zamanlı istek kuralı (NFR-08, FR-09.4).
import { prisma } from '../db.js'
import { AiHatasi } from './hatalar.js'

export const GUNLUK_ISTEK_SINIRI = 20

// Kayıt AI yanıtından sonra oluştuğu için devam eden istek veri tabanından görülemez (ER-S4).
const suren = new Set<number>()

/** `is` çalışırken aynı öğrencinin ikinci isteğini reddeder. */
export async function tekIstekle<T>(ogrenci_id: number, is: () => Promise<T>): Promise<T> {
  if (suren.has(ogrenci_id)) throw new AiHatasi('ISTEK_SURUYOR')
  suren.add(ogrenci_id)
  try {
    return await is()
  } finally {
    suren.delete(ogrenci_id)
  }
}

/** Türkiye saatiyle bugünün başlangıcı (yıl boyu UTC+3). */
export function gunBasi(simdi = new Date()): Date {
  const gun = simdi.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
  return new Date(`${gun}T00:00:00+03:00`)
}

/** Bugünkü kayıtlı istekler (HATA dahil, ER-S4) sınıra ulaştıysa AI çağrılmadan durdurur. */
export async function gunlukSiniriDenetle(ogrenci_id: number): Promise<void> {
  const sayi = await prisma.aiOneri.count({
    where: { ogrenci_id, olusturma_zamani: { gte: gunBasi() } },
  })
  if (sayi >= GUNLUK_ISTEK_SINIRI) throw new AiHatasi('GUNLUK_SINIR')
}
