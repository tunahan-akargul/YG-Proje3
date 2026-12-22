import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import { routes } from '../router'

describe('HomeView', () => {
  it('API sağlık durumunu gösterir', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: 'ok', database: 'up' }),
      }),
    )
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(HomeView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('API: çalışıyor')
    expect(wrapper.text()).toContain('Veri tabanı: bağlı')
  })
})
