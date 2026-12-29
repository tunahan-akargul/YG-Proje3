// Oturum: sunucuda imzalanan, httpOnly çerezde taşınan kısa bir belirteç (FR-11).
// Belirteçte yalnızca kullanıcı id'si ve bitiş zamanı bulunur; rol her istekte veri tabanından okunur.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { CookieOptions, Request } from 'express'
import { prisma } from '../db.js'

export const CEREZ_ADI = 'oturum'
export const OTURUM_SURESI_MS = 8 * 60 * 60 * 1000

export interface OturumKullanicisi {
  id: number
  kullanici_adi: string
  rol: 'OGRENCI' | 'DANISMAN' | 'YONETICI'
  ogrenci_id: number | null
  danisman_id: number | null
}

// Tanımsızsa her açılışta rastgele üretilir: kurulum kolay kalır, yalnızca yeniden başlatmada
// oturumlar kapanır. Sabit bir varsayılan olsaydı herkese açık repodan sahte oturum üretilebilirdi.
let rastgeleAnahtar: string | undefined
function imzaAnahtari(): string {
  const anahtar = process.env['OTURUM_ANAHTARI']?.trim()
  if (!anahtar) return (rastgeleAnahtar ??= randomBytes(32).toString('hex'))
  if (anahtar.length < 32) throw new Error('OTURUM_ANAHTARI en az 32 karakter olmalıdır.')
  return anahtar
}

const imzala = (veri: string) => createHmac('sha256', imzaAnahtari()).update(veri).digest()

export function belirtecOlustur(kullanici_id: number, simdi = Date.now()): string {
  const veri = `${kullanici_id}.${simdi + OTURUM_SURESI_MS}`
  return `${veri}.${imzala(veri).toString('base64url')}`
}

/** Geçerliyse kullanıcı id'sini, imza veya süre geçersizse null döner. */
export function belirtecCoz(belirtec: string, simdi = Date.now()): number | null {
  const eslesme = /^(\d{1,10})\.(\d{1,15})\.([\w-]+)$/.exec(belirtec)
  if (!eslesme) return null
  const [, id, bitis, imza] = eslesme
  const beklenen = imzala(`${id}.${bitis}`)
  const gelen = Buffer.from(imza!, 'base64url')
  if (gelen.length !== beklenen.length || !timingSafeEqual(gelen, beklenen)) return null
  return Number(bitis) > simdi ? Number(id) : null
}

export function cerezAyarlari(): CookieOptions {
  return {
    httpOnly: true, // JavaScript okuyamaz
    sameSite: 'strict', // başka siteden gelen isteklere eklenmez (CSRF)
    secure: process.env['NODE_ENV'] === 'production',
    path: '/api',
  }
}

function cerezOku(req: Request): string | undefined {
  for (const parca of (req.headers.cookie ?? '').split(';')) {
    const [ad, deger] = parca.trim().split('=', 2)
    if (ad === CEREZ_ADI) return deger
  }
  return undefined
}

const kullaniciAlanlari = {
  id: true,
  kullanici_adi: true,
  rol: true,
  ogrenci: { select: { id: true } },
  danisman: { select: { id: true } },
} as const

export async function kullaniciGetir(id: number): Promise<OturumKullanicisi | null> {
  const k = await prisma.kullanici.findUnique({ where: { id }, select: kullaniciAlanlari })
  return (
    k && {
      id: k.id,
      kullanici_adi: k.kullanici_adi,
      rol: k.rol,
      ogrenci_id: k.ogrenci?.id ?? null,
      danisman_id: k.danisman?.id ?? null,
    }
  )
}

export async function oturumKullanicisi(req: Request): Promise<OturumKullanicisi | null> {
  const belirtec = cerezOku(req)
  const id = belirtec ? belirtecCoz(belirtec) : null
  return id === null ? null : kullaniciGetir(id)
}
