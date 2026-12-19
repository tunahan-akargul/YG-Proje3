// Prisma sorgu sonuçlarını kural motorunun girdi tiplerine çeviren SAF dönüştürücüler.
// Neden ayrı dosya: motor Prisma'yı tanımamalı (FR-05.2); DB şekli değişirse yalnızca burası değişir.
import type {
  Donem,
  DonemTipi,
  KatalogDersi,
  OgrenciKaydi,
  DersSaati,
  AcilmaDonemi,
} from './tipler.js'

/** Prisma sorgusunun (route'taki include/select) dönüş şekli. */
export interface DbDers {
  kod: string
  ad: string
  akts: number
  acilma_donemi: AcilmaDonemi
  min_tamamlanan_akts: number | null
  onkosullar: { onkosul: { kod: string } }[]
  ders_saatleri: { gun: string; baslangic: Date; bitis: Date }[]
}
export interface DbDonem {
  kod: string
  tip: DonemTipi
  sira: number
}
export interface DbKayit {
  harf_notu: string
  ders: { kod: string }
  donem: { kod: string }
}

/**
 * `@db.Time(0)` Prisma'da 1970-01-01T..Z tarihi olarak gelir; saat/dakika UTC'den okunur.
 * Yerel saat dilimi kullanılsaydı sunucu TZ'sine göre çakışma sonucu değişirdi.
 */
export function saatMetni(t: Date): string {
  const iki = (n: number) => String(n).padStart(2, '0')
  return `${iki(t.getUTCHours())}:${iki(t.getUTCMinutes())}`
}

export function katalogEslestir(dersler: DbDers[]): KatalogDersi[] {
  return dersler.map((d) => ({
    kod: d.kod,
    ad: d.ad,
    akts: d.akts,
    acilma_donemi: d.acilma_donemi,
    onkosullar: d.onkosullar.map((o) => o.onkosul.kod),
    // null → undefined: motor "alan yok" ile "eşik var" ayrımını undefined ile yapar.
    min_tamamlanan_akts: d.min_tamamlanan_akts ?? undefined,
    ders_saatleri: d.ders_saatleri.map((s): DersSaati => ({
      gun: s.gun,
      baslangic: saatMetni(s.baslangic),
      bitis: saatMetni(s.bitis),
    })),
  }))
}

export const donemEslestir = (donemler: DbDonem[]): Donem[] =>
  donemler.map((d) => ({ kod: d.kod, tip: d.tip, sira: d.sira }))

export const kayitEslestir = (kayitlar: DbKayit[]): OgrenciKaydi[] =>
  kayitlar.map((k) => ({ ders_kodu: k.ders.kod, donem_kodu: k.donem.kod, harf_notu: k.harf_notu }))
