import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

const hesap = (rol: string) => ({
  id: 1,
  kullanici_adi: 'test_hesabi',
  rol,
  ogrenci_id: null,
  danisman_id: null,
})
const yanit = (status: number, govde: unknown) => ({
  ok: status < 400,
  status,
  json: async () => govde,
})

async function ac(yol: string, girisYaniti = yanit(200, hesap('OGRENCI')), ben = yanit(401, {})) {
  vi.resetModules() // oturum durumu modül düzeyindedir; her test temiz başlar
  const fetchMock = vi.fn(async (url: string, _secenek?: RequestInit) => {
    if (url === '/api/auth/ben') return ben
    if (url === '/api/auth/giris') return girisYaniti
    if (url === '/api/auth/cikis') return yanit(204, null)
    if (url === '/api/health') return yanit(200, { status: 'ok', database: 'up' })
    return yanit(200, [])
  })
  vi.stubGlobal('fetch', fetchMock)
  const { routes, korumaEkle } = await import('../router')
  const { default: App } = await import('../App.vue')
  const router = createRouter({ history: createMemoryHistory(), routes })
  korumaEkle(router)
  await router.push(yol)
  const sayfa = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  const girisYap = async () => {
    await sayfa.find('#kullanici-adi').setValue('test_hesabi')
    await sayfa.find('#parola').setValue('sentetik-parola')
    await sayfa.find('form').trigger('submit')
    await flushPromises()
  }
  const menu = () => sayfa.findAll('nav a').map((a) => a.attributes('href'))
  return { router, sayfa, girisYap, menu, fetchMock }
}

beforeEach(() => vi.unstubAllGlobals())

describe('giriş ve rol bazlı menü (#38)', () => {
  it('oturumsuz kullanıcı giriş sayfasına, girişten sonra istediği sayfaya gider', async () => {
    const { router, sayfa, girisYap, menu } = await ac('/donem-plani')
    expect(router.currentRoute.value.name).toBe('giris')
    expect(sayfa.find('nav').exists()).toBe(false)
    await girisYap()
    expect(router.currentRoute.value.path).toBe('/donem-plani')
    expect(menu()).toEqual(['/', '/profil', '/akademik-gecmis', '/donem-plani', '/ai-oneriler'])
  })

  it('danışman yalnızca kendi menüsünü görür ve öğrenci sayfası açamaz', async () => {
    const { router, menu } = await ac('/', undefined, yanit(200, hesap('DANISMAN')))
    expect(menu()).toEqual(['/', '/danisman'])
    await router.push('/donem-plani')
    expect(router.currentRoute.value.name).toBe('pano')
  })

  it('yanlış parolada mesaj gösterir ve parolayı temizler', async () => {
    const hatali = yanit(401, { error: 'Kullanıcı adı veya parola hatalı.' })
    const { router, sayfa, girisYap } = await ac('/', hatali)
    await girisYap()
    expect(sayfa.find('[role=alert]').text()).toBe('Kullanıcı adı veya parola hatalı.')
    expect((sayfa.find('#parola').element as HTMLInputElement).value).toBe('')
    expect(router.currentRoute.value.name).toBe('giris')
  })

  it('dış adrese yönlendirmez', async () => {
    const { router, girisYap } = await ac('/giris?sonra=//kotu.example')
    await girisYap()
    expect(router.currentRoute.value.fullPath).toBe('/')
  })

  it('çıkış yapınca giriş sayfasına döner', async () => {
    const { router, sayfa } = await ac('/', undefined, yanit(200, hesap('OGRENCI')))
    await sayfa.find('button.logout').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('giris')
  })
})
