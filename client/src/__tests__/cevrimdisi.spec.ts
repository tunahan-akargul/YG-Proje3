import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

const ornekPlan = {
  takma_ad: 'ogr_test',
  donem_kodu: '2027-BAHAR',
  durum: 'TASLAK',
  toplam_akts: 6,
  max_akts: 30,
  dersler: [{ kod: 'BIL102', ad: 'Nesne Yönelimli Programlama', akts: 6, saatler: ['PZT 09:00-12:00'] }],
  ihlaller: [{ seviye: 'UYARI', mesaj: 'AKTS alt sınırın altında.' }],
  saklama_zamani: '2026-12-30T09:00:00.000Z',
}
const ogrenci = { id: 1, kullanici_adi: 'ogr_test', rol: 'OGRENCI', ogrenci_id: 1, danisman_id: null }
const kayitliPlan = {
  id: 5,
  ogrenci_id: 1,
  donem_kodu: '2027-BAHAR',
  durum: 'TASLAK',
  ders_kodlari: ['BIL102'],
  kontrol: { toplam_akts: 6, max_akts: 30, kesinlestirilebilir: true, ihlaller: [] },
}
const yanitlar: Record<string, unknown> = {
  '/api/auth/ben': ogrenci,
  '/api/auth/giris': ogrenci,
  '/api/ogrenciler': [{ id: 1, takma_ad: 'ogr_test', sinif: 1 }],
  '/api/donemler': [{ id: 1, kod: '2027-BAHAR', tip: 'BAHAR' }],
  '/api/planlar/katalog': [
    { id: 1, kod: 'BIL102', ad: 'Nesne', akts: 6, onkosullar: [], ders_saatleri: [] },
  ],
}

let bagli: boolean

async function ac(yol: string) {
  vi.resetModules() // oturum ve bağlantı durumu modül düzeyindedir
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (!bagli) throw new TypeError('Failed to fetch')
      const govde = url.startsWith('/api/planlar?')
        ? { plan: kayitliPlan, kontrol: kayitliPlan.kontrol }
        : (yanitlar[url] ?? [])
      return { ok: true, status: url === '/api/auth/cikis' ? 204 : 200, json: async () => govde }
    }),
  )
  const { routes, korumaEkle } = await import('../router')
  const { default: App } = await import('../App.vue')
  const router = createRouter({ history: createMemoryHistory(), routes })
  korumaEkle(router)
  await router.push(yol)
  const sayfa = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  const dugme = (metin: string) => sayfa.findAll('button').find((b) => b.text().includes(metin))!
  return { router, sayfa, dugme }
}

beforeEach(() => {
  localStorage.clear()
  bagli = true
})

describe('çevrim dışı kullanım (#46)', () => {
  it('bağlantı yokken son planı salt-okunur gösterir, gelince istenen sayfaya döner', async () => {
    localStorage.setItem('son-plan-v1', JSON.stringify(ornekPlan))
    bagli = false
    const { router, sayfa, dugme } = await ac('/ai-oneriler')
    expect(router.currentRoute.value.name).toBe('cevrimdisi')
    expect(sayfa.text()).toContain('Nesne Yönelimli Programlama')
    expect(sayfa.text()).toContain('AKTS alt sınırın altında.')
    expect(sayfa.findAll('button')).toHaveLength(1) // yalnızca "Yeniden dene"

    bagli = true
    await dugme('Yeniden dene').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/ai-oneriler')
  })

  it('kayıtlı plan yoksa bunu söyler', async () => {
    bagli = false
    const { sayfa } = await ac('/')
    expect(sayfa.text()).toContain('Bu cihazda kayıtlı plan yok')
  })

  it('dönem planı açılınca kopya saklanır; bağlantı kesilince kaydetme kapanır', async () => {
    const { sayfa, dugme } = await ac('/donem-plani')
    expect(JSON.parse(localStorage.getItem('son-plan-v1')!)).toMatchObject({
      takma_ad: 'ogr_test',
      dersler: [{ kod: 'BIL102', akts: 6 }],
    })
    expect(dugme('Taslak Kaydet').attributes('disabled')).toBeUndefined()

    window.dispatchEvent(new Event('offline'))
    await flushPromises()
    expect(sayfa.find('[data-testid=cevrimdisi-uyari]').exists()).toBe(true)
    expect(dugme('Taslak Kaydet').attributes('disabled')).toBeDefined()
    expect(dugme('Planı Kesinleştir').attributes('disabled')).toBeDefined()

    await dugme('Yeniden dene').trigger('click')
    await flushPromises()
    expect(dugme('Taslak Kaydet').attributes('disabled')).toBeUndefined()
  })

  it('bağlantı kesilince AI önerisi istenemez', async () => {
    const { dugme } = await ac('/ai-oneriler')
    expect(dugme('Yeni AI Önerisi Al').attributes('disabled')).toBeUndefined()
    window.dispatchEvent(new Event('offline'))
    await flushPromises()
    expect(dugme('Yeni AI Önerisi Al').attributes('disabled')).toBeDefined()
  })

  it('çıkışta ve yeni girişte önceki kullanıcının planı silinir', async () => {
    localStorage.setItem('son-plan-v1', JSON.stringify(ornekPlan))
    const { dugme } = await ac('/')
    await dugme('Çıkış yap').trigger('click')
    await flushPromises()
    expect(localStorage.getItem('son-plan-v1')).toBeNull()

    localStorage.setItem('son-plan-v1', JSON.stringify(ornekPlan))
    const { girisYap } = await import('../stores/oturum')
    await girisYap('baska', 'sentetik-parola')
    expect(localStorage.getItem('son-plan-v1')).toBeNull()
  })
})
