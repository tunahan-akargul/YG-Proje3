import type { Response } from 'express'
import { z } from 'zod'

// CRUD uçlarının ortak yardımcıları. Amaç: her route'ta aynı hata biçimini kullanmak.
//   400 → istemci geçersiz veri gönderdi
//   404 → kayıt yok
//   409 → veri tabanı kısıtıyla çakışma (benzersizlik, bağlı kayıt)
//   500 → beklenmeyen sunucu hatası (ayrıntı istemciye verilmez, NFR-11)

// PostgreSQL INTEGER üst sınırı; daha büyük id'ler sorgu hatası yerine 400 alsın.
const PG_INTEGER_MAX = 2_147_483_647

// URL'deki :id parametresini pozitif tam sayıya çevirir; geçersizse null döner.
export function idOku(deger: string | string[] | undefined): number | null {
  if (typeof deger !== 'string' || !/^[0-9]+$/.test(deger)) return null
  const id = Number(deger)
  return id >= 1 && id <= PG_INTEGER_MAX ? id : null
}

// zod doğrulama hatasını, planlar.ts ile aynı biçimde 400 yanıtına çevirir.
export function gecersizGovde(res: Response, hata: z.ZodError) {
  res.status(400).json({
    error: 'Geçersiz istek gövdesi.',
    ayrintilar: hata.issues.map((i) => ({ yol: i.path.join('.'), mesaj: i.message })),
  })
}

// Prisma'nın bilinen hata kodları: https://pris.ly/d/prisma-errors
//   P2002 benzersizlik ihlali · P2003 yabancı anahtar ihlali · P2025 kayıt bulunamadı
export function prismaKodu(err: unknown): string | undefined {
  const kod = (err as { code?: unknown } | null)?.code
  return typeof kod === 'string' ? kod : undefined
}

// Beklenmeyen hata: tam ayrıntı yalnızca sunucu günlüğüne, istemciye genel mesaj.
export function sunucuHatasi(res: Response, err: unknown) {
  console.error(err)
  res.status(500).json({ error: 'Sunucu hatası' })
}
