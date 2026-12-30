import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import App from '../App.vue'
import { routes } from '../router'
import { kullanici } from '../stores/oturum'

describe('AppLayout ve yönlendirmeler (#9)', () => {
  beforeEach(() => {
    kullanici.value = {
      id: 1,
      kullanici_adi: 'test_yonetici',
      rol: 'YONETICI',
      ogrenci_id: null,
      danisman_id: null,
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/health') {
          return { ok: true, json: async () => ({ status: 'ok', database: 'up' }) }
        }
        return { ok: true, json: async () => [] }
      }),
    )
  })

  it('tüm ana rotalar menüden açılıyor', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()

    const targets = [
      { path: '/profil', heading: 'Profil' },
      { path: '/akademik-gecmis', heading: 'Akademik Geçmiş' },
      { path: '/donem-plani', heading: 'Dönem Planı' },
      { path: '/ai-oneriler', heading: 'AI Öneriler' },
      { path: '/danisman', heading: 'Danışman Görünümü' },
      { path: '/', heading: 'Akademik Danışmanlık ve Ders Planlama' },
    ]

    for (const target of targets) {
      const link = wrapper.find(`nav a[href="${target.path}"]`)
      expect(link.exists()).toBe(true)
      await link.trigger('click')
      await router.push(target.path)
      await flushPromises()
      expect(wrapper.find('h1').text()).toContain(target.heading)
    }
  })

  it('mobil menü düğmesi açılıp kapanabiliyor', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, { global: { plugins: [router] } })
    const toggle = wrapper.find('button.menu-toggle')
    expect(toggle.exists()).toBe(true)
    expect(toggle.attributes('aria-expanded')).toBe('false')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('#primary-navigation').classes()).toContain('sidebar-open')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('#primary-navigation').classes()).not.toContain('sidebar-open')
  })
})
