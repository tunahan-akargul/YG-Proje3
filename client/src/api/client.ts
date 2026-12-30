import { istekAt } from '@/stores/baglanti'

// Backend'e yapılan tüm istekler bu yardımcı üzerinden geçer.
export class ApiError extends Error {
  status: number
  body: unknown

  constructor(message: string, status: number, body?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

let oturumBitti: (() => void) | null = null

/** Oturum varken bir istek 401 alırsa çağrılacak işlev. */
export function oturumBitinceCagir(islev: () => void): void {
  oturumBitti = islev
}

// Giriş uçlarının 401'i "oturum bitti" değil, "parola yanlış" veya "giriş yapılmamış" demektir.
function oturumuDenetle(path: string, status: number): void {
  if (status === 401 && !path.startsWith('/auth/')) oturumBitti?.()
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  try {
    return await res.json()
  } catch {
    return null
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await istekAt(`/api${path}`)
  if (!res.ok) {
    oturumuDenetle(path, res.status)
    const body = await parseJsonSafe(res)
    const msg =
      typeof (body as { error?: unknown } | null)?.error === 'string'
        ? (body as { error: string }).error
        : `API hatası: ${res.status}`
    throw new ApiError(msg, res.status, body)
  }
  return (await res.json()) as T
}

export async function apiSend<T>(
  path: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  payload?: unknown,
): Promise<T> {
  const res = await istekAt(`/api${path}`, {
    method,
    headers: payload !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  })
  if (!res.ok) {
    oturumuDenetle(path, res.status)
    const body = await parseJsonSafe(res)
    const msg =
      typeof (body as { error?: unknown } | null)?.error === 'string'
        ? (body as { error: string }).error
        : `API hatası: ${res.status}`
    throw new ApiError(msg, res.status, body)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export interface HealthResponse {
  status: 'ok' | 'degraded'
  database: 'up' | 'down'
}

export interface OgrenciOzeti {
  id: number
  takma_ad: string
  sinif: number
  hedef: string
  ilgi_alanlari: string[]
  danisman_id: number
}

export interface DonemOzeti {
  id: number
  kod: string
  yil: number
  tip: 'GUZ' | 'BAHAR'
  sira: number
  /** Planlaması yapılan dönem (sunucudaki PLANLAMA_DONEMI). */
  planlama?: boolean
}

export interface GecmisDersi {
  ders_kodu: string
  ders_adi: string
  akts: number
  tur: string
  harf_notu: string
  durum: 'GECTI' | 'KALDI'
  son_not_mu: boolean
  gecerli_not: string
  gecerli_durum: 'GECTI' | 'KALDI'
}

export interface GecmisDonemi {
  donem_kodu: string
  yil: number
  tip: string
  sira: number
  toplam_akts: number
  dersler: GecmisDersi[]
}

export interface PlanlananDonem {
  plan_id: number
  donem_kodu: string
  durum: 'TASLAK' | 'KESINLESTIRILDI'
  guncelleme_zamani: string
  toplam_akts: number
  dersler: Array<{
    kod: string
    ad: string
    akts: number
    tur: string
  }>
}

export interface AkademikGecmisYaniti {
  ogrenci: {
    id: number
    takma_ad: string
    sinif: number
    hedef: string
    ilgi_alanlari: string[]
  }
  ozet: {
    gno: number | null
    tamamlanan_akts: number
    max_akts: number
    planlanan_akts: number
    toplam_ders_sayisi: number
    gecilen_ders_sayisi: number
    kalinan_ders_sayisi: number
  }
  donemler: GecmisDonemi[]
  planlanan_donemler: PlanlananDonem[]
}

export interface KuralIhlali {
  kural: string
  seviye: 'ENGEL' | 'UYARI'
  ders?: string
  eksik_onkosullar?: string[]
  mesaj: string
}

export interface KontrolSonucu {
  toplam_akts: number
  max_akts: number
  kesinlestirilebilir: boolean
  ihlaller: KuralIhlali[]
}

export interface KatalogDersiDto {
  id: number
  kod: string
  ad: string
  akts: number
  sinif: number
  acilma_donemi: 'GUZ' | 'BAHAR' | 'HER_IKISI'
  tur: 'ZORUNLU' | 'SECMELI'
  min_tamamlanan_akts: number | null
  etiketler: string[]
  onkosullar: string[]
  ders_saatleri: Array<{
    gun: string
    baslangic: string
    bitis: string
  }>
}

export interface DonemPlaniDto {
  id: number
  ogrenci_id: number
  donem_id: number
  donem_kodu: string
  durum: 'TASLAK' | 'KESINLESTIRILDI'
  kaynak_oneri_id: number | null
  guncelleme_zamani: string
  ders_kodlari: string[]
  kontrol: KontrolSonucu
}

export type OneriKuralDurumu = 'UYGUN' | 'UYARI' | 'ENGEL'
export type OneriDurumuDto = 'BEKLIYOR' | 'KABUL' | 'RET' | 'DUZENLENDI' | 'BOS' | 'HATA'
export type BelirsizlikDto = 'DUSUK' | 'ORTA' | 'YUKSEK'

export interface AiOneriDetayDto {
  id?: number
  onerilen_kod: string
  ders_adi?: string
  akts?: number
  oncelik: number
  gerekce: string
  kullanilan_girdiler: string[]
  kural_durumu: OneriKuralDurumu
  kural_ihlalleri: KuralIhlali[]
  kullanici_karari?: 'KABUL' | 'RET' | null
}

export interface OgrenmeOnerisiDto {
  baslik: string
  aciklama: string
  ilgili_ders?: string
}

export interface AiOneriDto {
  /** Alınabilecek ders olmadığı için AI'a sorulmayan sonuç kaydedilmez ve id almaz. */
  id: number | null
  ogrenci_id: number
  donem_kodu: string
  durum: OneriDurumuDto
  hata_kodu?: string | null
  genel_gerekce: string | null
  belirsizlik: BelirsizlikDto | null
  belirsizlik_nedeni?: string | null
  uyarilar: string[]
  ogrenme_onerileri: OgrenmeOnerisiDto[]
  model_adi: string
  model_surumu: string
  prompt_surumu: string
  olusturma_zamani: string
  karar_zamani?: string | null
  tavsiye_etiketi?: string
  tumunu_kabul_edilebilir?: boolean
  detaylar: AiOneriDetayDto[]
}
