// Uç testleri varsayılan olarak yönetici oturumuyla çalışır; böylece her test giriş yapmak zorunda kalmaz.
// Gerçek oturum ve erişim kuralları yetki.test.ts içinde (vi.unmock ile) sınanır.
import { vi } from 'vitest'

vi.mock('../auth/oturum.js', async (asil) => ({
  ...(await asil<typeof import('../auth/oturum.js')>()),
  oturumKullanicisi: async () => ({
    id: 1,
    kullanici_adi: 'test_yonetici',
    rol: 'YONETICI',
    ogrenci_id: null,
    danisman_id: null,
  }),
}))
