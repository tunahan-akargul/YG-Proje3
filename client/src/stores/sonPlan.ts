// Son yüklenen dönem planının bu cihazdaki salt-okunur kopyası (çevrim dışı görünüm, #46).
// Not, GNO ve hedef saklanmaz. Kopya, çıkışta ve yeni girişte silinir.
export interface SonPlan {
  takma_ad: string
  donem_kodu: string
  durum: 'TASLAK' | 'KESINLESTIRILDI'
  toplam_akts: number
  max_akts: number
  dersler: { kod: string; ad: string; akts: number; saatler: string[] }[]
  ihlaller: { seviye: 'ENGEL' | 'UYARI'; mesaj: string }[]
  saklama_zamani: string
}

const ANAHTAR = 'son-plan-v1'

// Depolama kapalı veya dolu olabilir (ör. gizli pencere); çevrim dışı kopya asıl işi bozmamalıdır.
export function sonPlaniSakla(plan: SonPlan): void {
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify(plan))
  } catch {
    sonPlaniSil()
  }
}

export function sonPlaniOku(): SonPlan | null {
  try {
    return JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null') as SonPlan | null
  } catch {
    return null
  }
}

export function sonPlaniSil(): void {
  try {
    localStorage.removeItem(ANAHTAR)
  } catch {
    // Depolamaya erişilemiyorsa silinecek kopya da yoktur.
  }
}
