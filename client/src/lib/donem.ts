import type { DonemOzeti } from '@/api/client'

/** Sunucunun işaretlediği planlama dönemi; işaretli dönem yoksa listedeki son dönem. */
export function varsayilanDonemKodu(donemler: DonemOzeti[]): string {
  return (donemler.find((d) => d.planlama) ?? donemler.at(-1))?.kod ?? ''
}
