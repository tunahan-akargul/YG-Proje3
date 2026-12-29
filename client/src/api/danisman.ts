import type { KontrolSonucu, KuralIhlali, PlanlananDonem } from './client'

export interface DanismanOzeti {
  id: number
  takma_ad: string
}

export interface IzlenenOgrenci {
  id: number
  takma_ad: string
  sinif: number
  gno: number | null
  aktif_plan: { id: number; donem_kodu: string; durum: PlanlananDonem['durum'] } | null
  engel_sayisi: number | null
}

export interface DanismanOgrencileriYaniti {
  danisman: DanismanOzeti
  ogrenciler: IzlenenOgrenci[]
}

export interface IzlenenOneri {
  id: number
  donem_kodu: string
  durum: 'BEKLIYOR' | 'KABUL' | 'RET' | 'DUZENLENDI' | 'BOS' | 'HATA'
  hata_kodu: string | null
  genel_gerekce: string | null
  belirsizlik: 'DUSUK' | 'ORTA' | 'YUKSEK' | null
  belirsizlik_nedeni: string | null
  uyarilar: string[]
  model_adi: string
  model_surumu: string
  prompt_surumu: string
  olusturma_zamani: string
  karar_zamani: string | null
  detaylar: Array<{
    id: number
    onerilen_kod: string
    ders_adi: string | null
    akts: number | null
    oncelik: number
    gerekce: string
    kullanilan_girdiler: string[]
    kural_durumu: 'UYGUN' | 'UYARI' | 'ENGEL'
    kural_ihlalleri: KuralIhlali[]
    kullanici_karari: 'KABUL' | 'RET' | null
  }>
}

export interface DanismanOgrenciDetayi {
  ogrenci: {
    id: number
    takma_ad: string
    sinif: number
    hedef: string
    ilgi_alanlari: string[]
  }
  gno: number | null
  aktif_plan: {
    id: number
    donem_kodu: string
    durum: PlanlananDonem['durum']
    guncelleme_zamani: string
    dersler: PlanlananDonem['dersler']
    kontrol: KontrolSonucu
  } | null
  oneriler: IzlenenOneri[]
}
