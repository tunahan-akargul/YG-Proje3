import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import AiOnerilerView from '../views/AiOnerilerView.vue'
import { routes } from '../router'

const mockOgrenciler = [
  {
    id: 1,
    takma_ad: 'ogr_ada',
    sinif: 3,
    hedef: 'Yapay zekâ ve makine öğrenmesi',
    ilgi_alanlari: ['yapay-zeka', 'veri'],
    danisman_id: 1,
  },
]

const mockDonemler = [{ id: 8, kod: '2027-BAHAR', yil: 2027, tip: 'BAHAR', sira: 8 }]

const mockOneri = {
  id: 77,
  ogrenci_id: 1,
  donem_kodu: '2027-BAHAR',
  durum: 'BEKLIYOR',
  genel_gerekce: 'Yapay zekâ hedefinize uygun dersler seçildi.',
  belirsizlik: 'DUSUK',
  belirsizlik_nedeni: null,
  uyarilar: [],
  ogrenme_onerileri: [
    { baslik: 'NumPy tekrarı', aciklama: 'Dönem öncesi temel alıştırmalar yapın.' },
  ],
  model_adi: 'gemini-2.5-flash',
  model_surumu: '2026-12',
  prompt_surumu: 'prompt_v1',
  olusturma_zamani: '2026-12-27T20:00:00Z',
  detaylar: [
    {
      id: 1,
      onerilen_kod: 'BIL304',
      ders_adi: 'Makine Öğrenmesi',
      akts: 6,
      oncelik: 1,
      gerekce: 'Yapay zekâ hedefinin çekirdek dersidir.',
      kullanilan_girdiler: ['hedef', 'ilgi:yapay-zeka'],
      kural_durumu: 'UYGUN',
      kural_ihlalleri: [],
    },
    {
      id: 2,
      onerilen_kod: 'BIL999',
      ders_adi: 'Katalog Dışı',
      akts: 0,
      oncelik: 2,
      gerekce: 'Uydurma ders testi.',
      kullanilan_girdiler: ['hedef'],
      kural_durumu: 'ENGEL',
      kural_ihlalleri: [
        { kural: 'KR-08', seviye: 'ENGEL', ders: 'BIL999', mesaj: 'Katalogda bulunamadı.' },
      ],
    },
  ],
}

describe('AiOnerilerView (#33)', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/ogrenciler') return { ok: true, json: async () => mockOgrenciler }
      if (url === '/api/donemler') return { ok: true, json: async () => mockDonemler }
      if (url === '/api/oneriler' && init?.method === 'POST') {
        return { ok: true, json: async () => mockOneri }
      }
      if (url === '/api/oneriler/77/karar' && init?.method === 'PATCH') {
        return { ok: true, json: async () => ({ ...mockOneri, durum: 'KABUL' }) }
      }
      if (url.startsWith('/api/planlar?')) {
        return { ok: true, json: async () => ({ plan: null }) }
      }
      if (url === '/api/planlar' && init?.method === 'PUT') {
        return { ok: true, json: async () => ({ id: 5, ders_kodlari: ['BIL304'] }) }
      }
      return { ok: false, status: 404, json: async () => ({ error: 'Bulunamadı' }) }
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  it('AC-13, AC-05, FR-07: tavsiye etiketini, gerekçeyi, kullanılan bilgileri gösterir ve ⛔ öğeyi kilitler', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/ai-oneriler')
    await router.isReady()

    const wrapper = mount(AiOnerilerView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.get('[data-testid="tavsiye-etiketi"]').text()).toContain(
      'AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez.',
    )

    const alBtn = wrapper.findAll('button').find((b) => b.text().includes('Yeni AI Önerisi Al'))
    await alBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('BIL304')
    expect(wrapper.text()).toContain('Bu öneride kullanılan bilgiler:')
    expect(wrapper.text()).toContain('İlgi: yapay zeka')
    expect(wrapper.text()).toContain('✅ Uygun')
    expect(wrapper.text()).toContain('⛔ Kural İhlali')

    const bil999Checkbox = wrapper.get('input[aria-label="BIL999 dersini seç"]')
    expect(bil999Checkbox.attributes('disabled')).toBeDefined()

    const kabulBtn = wrapper.findAll('button').find((b) => b.text().includes('Tümüyle Kabul Et'))
    await kabulBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Öneri kabul edildi')
    const putCall = fetchMock.mock.calls.find(
      ([u, opts]) => u === '/api/planlar' && opts?.method === 'PUT',
    )
    expect(putCall).toBeDefined()
    const putBody = JSON.parse(String(putCall![1].body))
    expect(putBody.ders_kodlari).toEqual(['BIL304'])
    expect(putBody.ders_kodlari).not.toContain('BIL999')
  })

  it.each([
    [{ error: 'Servis kapalı' }, 'AI servisi şu anda yanıt vermiyor'],
    [{ error: 'AI servisi şu anda yoğun.', hata_kodu: 'YOGUN' }, 'AI servisi şu anda yoğun.'],
  ])('AC-06: AI hatasında Türkçe güvenli mesaj ve manuel plan bağlantısı gösterir', async (govde, mesaj) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/ogrenciler') return { ok: true, json: async () => mockOgrenciler }
        if (url === '/api/donemler') return { ok: true, json: async () => mockDonemler }
        if (url === '/api/oneriler' && init?.method === 'POST') {
          return { ok: false, status: 503, json: async () => govde }
        }
        return { ok: false, status: 404, json: async () => ({ error: 'Bulunamadı' }) }
      }),
    )

    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/ai-oneriler')
    await router.isReady()

    const wrapper = mount(AiOnerilerView, { global: { plugins: [router] } })
    await flushPromises()

    const alBtn = wrapper.findAll('button').find((b) => b.text().includes('Yeni AI Önerisi Al'))
    await alBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(mesaj)
    expect(wrapper.find('a[href="/donem-plani"]').exists()).toBe(true)
  })
})
