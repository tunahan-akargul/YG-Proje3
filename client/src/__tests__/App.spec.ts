import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import HomeView from '../views/HomeView.vue'

describe('HomeView', () => {
  it('API sağlık durumunu gösterir', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: 'ok', database: 'up' }),
      }),
    )
    const wrapper = mount(HomeView)
    await flushPromises()
    expect(wrapper.text()).toContain('API: çalışıyor')
    expect(wrapper.text()).toContain('Veri tabanı: bağlı')
  })
})
