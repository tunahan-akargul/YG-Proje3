/**
 * E2E veri tabanının adresi. Testler plan ve öneri kayıtlarını SİLDİĞİ için veri tabanı adı
 * `_e2e` ile bitmek zorundadır; böylece geliştirme veya demo verisi yanlışlıkla silinemez.
 */
export function e2eVeriTabani(): string {
  const adres =
    process.env['E2E_DATABASE_URL'] ??
    'postgresql://proje3:proje3@localhost:5432/proje3_e2e?schema=public'
  if (!new URL(adres).pathname.endsWith('_e2e')) {
    throw new Error('E2E_DATABASE_URL yalnızca adı "_e2e" ile biten bir veri tabanını gösterebilir.')
  }
  return adres
}

/** Yalnızca geçici test veri tabanındaki sentetik hesapların parolası; başka hiçbir yerde kullanılmaz. */
export const E2E_PAROLA = 'yalnizca-e2e-testi'
