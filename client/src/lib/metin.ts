// Sunucudan gelen kodların ekranda gösterilen karşılıkları.
import type { BelirsizlikDto, OneriDurumuDto } from '@/api/client'

/** "2027-GUZ" → "2027 Güz" */
export function donemAdi(kod: string): string {
  return kod.replace(/-GUZ$/, ' Güz').replace(/-BAHAR$/, ' Bahar')
}

const GUNLER: Record<string, string> = {
  PZT: 'Pazartesi',
  SAL: 'Salı',
  CAR: 'Çarşamba',
  PER: 'Perşembe',
  CUM: 'Cuma',
  CMT: 'Cumartesi',
  PAZ: 'Pazar',
}

export function saatMetni(s: { gun: string; baslangic: string; bitis: string }): string {
  return `${GUNLER[s.gun] ?? s.gun} ${s.baslangic}–${s.bitis}`
}

const GIRDILER: Record<string, string> = {
  hedef: 'Hedefiniz',
  sinif: 'Sınıfınız',
  'kisit:max_akts': 'AKTS sınırı',
}

/** AI'ın kullandığını belirttiği bilgi: "tamamlanan:BIL307" → "Tamamlanan: BIL307" */
export function girdiMetni(girdi: string): string {
  const sabit = GIRDILER[girdi]
  if (sabit) return sabit
  const [tur, ...kalan] = girdi.split(':')
  const deger = kalan.join(':')
  if (tur === 'ilgi') return `İlgi: ${deger.replaceAll('-', ' ')}`
  if (tur === 'tamamlanan') return `Tamamlanan: ${deger}`
  if (tur === 'kalinan') return `Kalınan: ${deger}`
  return girdi
}

export const BELIRSIZLIK: Record<BelirsizlikDto, string> = {
  DUSUK: 'Düşük',
  ORTA: 'Orta',
  YUKSEK: 'Yüksek',
}

export const ONERI_DURUMU: Record<OneriDurumuDto, { metin: string; sinif: string }> = {
  BEKLIYOR: { metin: 'Karar bekliyor', sinif: 'badge-info' },
  KABUL: { metin: 'Kabul edildi', sinif: 'badge-success' },
  DUZENLENDI: { metin: 'Düzenlenerek kabul edildi', sinif: 'badge-success' },
  RET: { metin: 'Reddedildi', sinif: 'badge-danger' },
  BOS: { metin: 'Uygun öneri yok', sinif: 'badge-warn' },
  HATA: { metin: 'Alınamadı', sinif: 'badge-warn' },
}
