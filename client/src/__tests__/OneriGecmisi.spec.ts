import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import AiOnerilerView from '../views/AiOnerilerView.vue'
import { routes } from '../router'

const detay = (onerilen_kod: string, kullanici_karari: string | null) => ({
  id: 1,
  onerilen_kod,
  oncelik: 1,
  gerekce: 'Hedefinizle ilgili bir derstir.',
  kullanilan_girdiler: ['hedef'],
  kural_durumu: 'UYGUN',
  kural_ihlalleri: [],
  kullanici_karari,
})
const oneri = (id: number, durum: string, detaylar: unknown[], ek = {}) => ({
  id,
  ogrenci_id: 1,
  donem_kodu: '2027-GUZ',
  durum,
  genel_gerekce: 'Genel gerekçe metni.',
  belirsizlik: 'DUSUK',
  uyarilar: [],
  ogrenme_onerileri: [],
  model_adi: 'm',
  model_surumu: 'm',
  prompt_surumu: 'prompt_v1',
  olusturma_zamani: '2026-12-29T09:00:00Z',
  detaylar,
  ...ek,
})

const gecmis = [
  oneri(3, 'BEKLIYOR', [detay('BIL304', null)]),
  oneri(2, 'DUZENLENDI', [detay('BIL308', 'KABUL'), detay('BIL302', 'RET')]),
  oneri(1, 'HATA', []),
]
const fetchMock = vi.fn(async (url: string, _secenek?: RequestInit) => {
  const govde: unknown =
    url === '/api/ogrenciler'
      ? [{ id: 1, takma_ad: 'ogr_ada', sinif: 3 }]
      : url === '/api/donemler'
        ? [
            { id: 1, kod: '2027-GUZ' },
            { id: 2, kod: '2028-BAHAR' },
          ]
        : url === '/api/ogrenciler/1/oneriler'
          ? gecmis
          : { plan: null }
  return { ok: true, status: 200, json: async () => govde }
})

async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const sayfa = mount(AiOnerilerView, { global: { plugins: [router] } })
  await flushPromises()
  return sayfa
}

describe('öneri geçmişi (#34, AC-07)', () => {
  beforeEach(() => {
    fetchMock.mockClear()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('durumları ve kabul edilen dersleri listeler; hatalı istek açılamaz', async () => {
    const satirlar = (await ac()).findAll('.liste li')
    expect(satirlar).toHaveLength(3)
    expect(satirlar[0]!.text()).toContain('Karar bekliyor')
    expect(satirlar[1]!.text()).toContain('Kabul edilen: BIL308')
    expect(satirlar[1]!.text()).not.toContain('BIL302')
    expect(satirlar[2]!.find('button').exists()).toBe(false)
  })

  it('karara bağlanmış öneri salt-okunur açılır', async () => {
    const sayfa = await ac()
    await sayfa.findAll('.liste button')[1]!.trigger('click')
    for (const d of sayfa.findAll('.decision-bar button'))
      expect(d.attributes('disabled')).toBeDefined()
  })

  it('bekleyen öneri geçmişten kabul edilir ve kendi döneminin planına eklenir', async () => {
    const sayfa = await ac()
    await sayfa.findAll('.liste button')[0]!.trigger('click')
    await sayfa.find('#ai-donem-sec').setValue('2028-BAHAR')
    await sayfa.find('.decision-bar .btn-primary').trigger('click')
    await flushPromises()
    const istek = (yontem: string) => fetchMock.mock.calls.find((c) => c[1]?.method === yontem)!
    expect(istek('PATCH')[0]).toBe('/api/oneriler/3/karar')
    expect(JSON.parse(String(istek('PUT')[1]!.body))).toMatchObject({
      donem_kodu: '2027-GUZ',
      ders_kodlari: ['BIL304'],
      kaynak_oneri_id: 3,
    })
  })
})
