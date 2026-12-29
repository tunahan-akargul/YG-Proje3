// Öğrenci başına günlük istek sınırı ve tek eş zamanlı istek kuralı (NFR-08, FR-09.4).
// Sayaç bellekte tutulur: sunucu yeniden başlarsa sıfırlanır. AI istekleri AI_Oneri tablosuna
// kaydedilmeye başlayınca (#34) günlük sayı oradan okunmalıdır.
import { AiHatasi } from './hatalar.js'

export const GUNLUK_ISTEK_SINIRI = 20

const suren = new Set<number>()
let gun = ''
let sayac = new Map<number, number>()

const bugun = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })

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

/** AI çağrısından hemen önce bir hak düşer; hak kalmadıysa AI çağrılmaz. */
export function hakKullan(ogrenci_id: number): void {
  if (gun !== bugun()) {
    gun = bugun()
    sayac = new Map()
  }
  const kullanilan = sayac.get(ogrenci_id) ?? 0
  if (kullanilan >= GUNLUK_ISTEK_SINIRI) throw new AiHatasi('GUNLUK_SINIR')
  sayac.set(ogrenci_id, kullanilan + 1)
}

/** Yalnızca testler için. */
export function sinirlariSifirla(): void {
  suren.clear()
  sayac.clear()
}
