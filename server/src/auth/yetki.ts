// Erişim kuralları (FR-11.2, FR-11.3, AC-12):
//   Öğrenci  → yalnızca kendi verisi; kendi profilini ve planını değiştirir, notlarını değiştiremez.
//   Danışman → atanmış öğrencilerinin verisini yalnızca okur.
//   Yönetici → tümü (hesap, ders, dönem ve not kaydı yönetimi).
import type { RequestHandler, Response } from 'express'
import { prisma } from '../db.js'
import { idOku } from '../lib/http.js'
import { oturumKullanicisi, type OturumKullanicisi } from './oturum.js'

export type Erisim = 'oku' | 'yaz'

const erisimTuru = (yontem: string): Erisim =>
  yontem === 'GET' || yontem === 'HEAD' ? 'oku' : 'yaz'

export const kullanici = (res: Response) => res.locals['kullanici'] as OturumKullanicisi

const yasak = (res: Response) =>
  void res.status(403).json({ error: 'Bu işlem için yetkiniz yok.' })

export const oturumGerekli: RequestHandler = async (req, res, next) => {
  const k = await oturumKullanicisi(req)
  if (!k) {
    res.status(401).json({ error: 'Lütfen giriş yapın.' })
    return
  }
  res.locals['kullanici'] = k
  next()
}

export const rolGerekli =
  (...roller: OturumKullanicisi['rol'][]): RequestHandler =>
  (_req, res, next) => {
    if (roller.includes(kullanici(res).rol)) next()
    else yasak(res)
  }

/** Okuma tüm oturumlara açık, yazma yalnızca yöneticiye. */
export const yazmaYoneticiye: RequestHandler = (req, res, next) => {
  if (erisimTuru(req.method) === 'oku') next()
  else rolGerekli('YONETICI')(req, res, next)
}

async function erisebilirMi(k: OturumKullanicisi, ogrenci_id: number, erisim: Erisim) {
  if (k.rol === 'YONETICI') return true
  if (k.rol === 'OGRENCI') return k.ogrenci_id === ogrenci_id
  if (erisim === 'yaz' || k.danisman_id === null) return false
  const ogrenci = await prisma.ogrenci.findUnique({
    where: { id: ogrenci_id },
    select: { danisman_id: true },
  })
  return ogrenci?.danisman_id === k.danisman_id
}

/**
 * Öğrenci id'si sorguda veya gövdede gelen uçlar için. Yetki yoksa 403 yanıtını yazar ve false döner.
 * Olmayan öğrenci de 403 alır; böylece kayıtlı id'ler denenerek öğrenilemez.
 */
export async function ogrenciYetkisi(res: Response, ogrenci_id: number, erisim: Erisim) {
  if (await erisebilirMi(kullanici(res), ogrenci_id, erisim)) return true
  yasak(res)
  return false
}

/** /api/ogrenciler/:id altındaki tüm uçlar için. */
export const ogrenciKaynagi: RequestHandler = async (req, res, next) => {
  const id = idOku(req.params['id'])
  if (id === null) {
    res.status(400).json({ error: 'Geçersiz öğrenci id.' })
    return
  }
  // Hesap silme öğrencinin kendisine de kapalıdır.
  if (req.method === 'DELETE' && kullanici(res).rol !== 'YONETICI') {
    yasak(res)
    return
  }
  if (await ogrenciYetkisi(res, id, erisimTuru(req.method))) next()
}

/** /api/danismanlar/:id altındaki uçlar: danışman yalnızca kendi id'siyle. */
export const danismanKaynagi: RequestHandler = (req, res, next) => {
  const k = kullanici(res)
  if (k.rol === 'YONETICI' || k.danisman_id === idOku(req.params['id'])) next()
  else yasak(res)
}

/** Öğrenci listesi sorgusunu oturumun görebileceği kayıtlarla sınırlar. */
export function gorunurOgrenciler(k: OturumKullanicisi) {
  if (k.rol === 'YONETICI') return {}
  // -1 hiçbir kayda uymaz; Prisma'da undefined ise filtreyi tümüyle kaldırırdı.
  return k.rol === 'DANISMAN' ? { danisman_id: k.danisman_id ?? -1 } : { id: k.ogrenci_id ?? -1 }
}
