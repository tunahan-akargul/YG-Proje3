// FR-05.5: Sayısal kurallar koda gömülmez. Değerler kod dışındaki
// kural-parametreleri.json dosyasında durur; örneğin üst sınırı 30 → 32 yapmak için
// yalnızca JSON dosyası değiştirilir, kod değişmez.
// Kaynak değerler: docs/analiz/akademik-kurallar.md §1.1 (not tablosu) ve §1.2 (H-04, H-05).
import { z } from 'zod'
import hamParametreler from './kural-parametreleri.json' with { type: 'json' }

const harfNotlari = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF'] as const
const harfNotu = z.enum(harfNotlari)

// Yapılandırma da "dışarıdan gelen veri" sayılır (CONTRIBUTING): yanlış yazılmış bir
// değer sessizce yanlış kural sonucu üretmesin diye uygulama açılırken zod ile doğrulanır.
const parametreSemasi = z
  .object({
    /** GNO >= esikYuksekGno → aktsUstSinirYuksek (H-04) */
    aktsUstSinirYuksek: z.number().int().positive(),
    /** esikSinamaliGno <= GNO < esikYuksekGno → aktsUstSinirNormal */
    aktsUstSinirNormal: z.number().int().positive(),
    /** GNO < esikSinamaliGno (sınamalı) → aktsUstSinirSinamali */
    aktsUstSinirSinamali: z.number().int().positive(),
    esikYuksekGno: z.number().min(0).max(4),
    esikSinamaliGno: z.number().min(0).max(4),
    /** GNO tanımsızken (yeni öğrenci) uygulanan sınır. */
    aktsUstSinirGnoTanimsiz: z.number().int().positive(),
    /** H-05: altında kalan plan KR-03 uyarısı alır. */
    aktsAltSinir: z.number().int().nonnegative(),
    katsayilar: z.record(harfNotu, z.number().min(0).max(4)),
    /** Son notu bu kümedeyse ders geçilmiş sayılır (DD ve üzeri). */
    gecerNotlar: z.array(harfNotu).nonempty(),
  })
  .refine((p) => p.esikSinamaliGno <= p.esikYuksekGno, {
    message: 'esikSinamaliGno, esikYuksekGno değerinden büyük olamaz.',
  })
  .refine(
    (p) =>
      p.aktsUstSinirSinamali <= p.aktsUstSinirNormal &&
      p.aktsUstSinirNormal <= p.aktsUstSinirYuksek,
    { message: 'AKTS üst sınırları şu sırada olmalı: sınamalı <= normal <= yüksek.' },
  )

// Motorun kullandığı tip: harf notu kayıtlardan string olarak geldiği için
// katsayı tablosu ve geçer not listesi string anahtarla sorgulanabilir tutulur.
export interface KuralParametreleri {
  aktsUstSinirYuksek: number
  aktsUstSinirNormal: number
  aktsUstSinirSinamali: number
  esikYuksekGno: number
  esikSinamaliGno: number
  aktsUstSinirGnoTanimsiz: number
  aktsAltSinir: number
  katsayilar: Readonly<Record<string, number>>
  gecerNotlar: readonly string[]
}

export const VARSAYILAN_PARAMETRELER: KuralParametreleri = parametreSemasi.parse(hamParametreler)
