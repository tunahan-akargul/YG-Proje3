// Kural motoru tipleri. Çıktı alanları docs/analiz/akademik-kurallar.md §2.3
// sözleşmesiyle BİREBİR (snake_case) tutulur; testler bu alan adlarına dayanır.

export type HarfNotu = 'AA' | 'BA' | 'BB' | 'CB' | 'CC' | 'DC' | 'DD' | 'FD' | 'FF'
export type AcilmaDonemi = 'GUZ' | 'BAHAR' | 'HER_IKISI'
export type DonemTipi = 'GUZ' | 'BAHAR'
export type KuralKodu =
  | 'KR-01'
  | 'KR-02'
  | 'KR-03'
  | 'KR-04'
  | 'KR-05'
  | 'KR-06'
  | 'KR-07'
  | 'KR-08'
  | 'KR-09'
  | 'KR-10'
  | 'KR-11'
export type Seviye = 'ENGEL' | 'UYARI'

export interface OgrenciKaydi {
  ders_kodu: string
  donem_kodu: string
  harf_notu: string
}

export interface DersSaati {
  gun: string
  baslangic: string // 'HH:MM'
  bitis: string // 'HH:MM'
}

export interface KatalogDersi {
  kod: string
  ad: string
  akts: number
  acilma_donemi: AcilmaDonemi
  onkosullar: string[]
  min_tamamlanan_akts?: number
  ders_saatleri: DersSaati[]
}

export interface Donem {
  kod: string
  tip: DonemTipi
  /** Kronolojik sıra; küçük = daha eski. */
  sira: number
}

export interface Ihlal {
  kural: KuralKodu
  seviye: Seviye
  /** KR-04'te 'KOD1+KOD2'. Plan geneli kurallarda (KR-02, KR-03, KR-11) yoktur. */
  ders?: string
  /** Yalnızca KR-01. */
  eksik_onkosullar?: string[]
  mesaj: string
}

export interface KontrolSonucu {
  toplam_akts: number
  max_akts: number
  kesinlestirilebilir: boolean
  ihlaller: Ihlal[]
}

export interface KontrolGirdisi {
  ogrenci_kayitlari: OgrenciKaydi[]
  katalog: KatalogDersi[]
  donemler: Donem[]
  donem_kodu: string
  /** Mükerrer kod içerebilir (KR-07). */
  plan_ders_kodlari: string[]
}
