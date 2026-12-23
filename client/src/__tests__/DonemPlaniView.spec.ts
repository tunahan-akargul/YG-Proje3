import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import DonemPlaniView from '../views/DonemPlaniView.vue'

const mockOgrenciler = [
  {
    id: 3,
    takma_ad: 'ogr_cem',
    sinif: 1,
    hedef: 'Programlama ve oyun geliştirme',
    ilgi_alanlari: ['programlama'],
    danisman_id: 2,
  },
]

const mockDonemler = [{ id: 8, kod: '2027-BAHAR', yil: 2027, tip: 'BAHAR', sira: 8 }]

const mockKatalog = [
  {
    id: 1,
    kod: 'BIL102',
    ad: 'Programlama II',
    akts: 6,
    sinif: 1,
    acilma_donemi: 'BAHAR',
    tur: 'ZORUNLU',
    min_tamamlanan_akts: null,
    etiketler: ['programlama'],
    onkosullar: ['BIL101'],
    ders_saatleri: [{ gun: 'PZT', baslangic: '09:00', bitis: '11:00' }],
  },
  {
    id: 2,
    kod: 'FIZ102',
    ad: 'Fizik II',
    akts: 6,
    sinif: 1,
    acilma_donemi: 'BAHAR',
    tur: 'ZORUNLU',
    min_tamamlanan_akts: null,
    etiketler: ['fizik'],
    onkosullar: ['FIZ101'],
    ders_saatleri: [{ gun: 'SAL', baslangic: '13:00', bitis: '15:00' }],
  },
]

describe('DonemPlaniView (#15)', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/ogrenciler') {
        return { ok: true, json: async () => mockOgrenciler }
      }
      if (url === '/api/donemler') {
        return { ok: true, json: async () => mockDonemler }
      }
      if (url === '/api/planlar/katalog') {
        return { ok: true, json: async () => mockKatalog }
      }
      if (url.startsWith('/api/planlar?') && (!init || !init.method || init.method === 'GET')) {
        return {
          ok: true,
          json: async () => ({
            plan: {
              id: 12,
              ogrenci_id: 3,
              donem_id: 8,
              donem_kodu: '2027-BAHAR',
              durum: 'TASLAK',
              kaynak_oneri_id: null,
              guncelleme_zamani: '2026-12-22T12:00:00Z',
              ders_kodlari: ['BIL102'],
              kontrol: {
                toplam_akts: 6,
                max_akts: 30,
                kesinlestirilebilir: true,
                ihlaller: [],
              },
            },
            kontrol: {
              toplam_akts: 6,
              max_akts: 30,
              kesinlestirilebilir: true,
              ihlaller: [],
            },
          }),
        }
      }
      if (url === '/api/planlar/dogrula' && init?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            toplam_akts: 12,
            max_akts: 30,
            kesinlestirilebilir: false,
            ihlaller: [
              {
                kural: 'KR-01',
                seviye: 'ENGEL',
                ders: 'FIZ102',
                eksik_onkosullar: ['FIZ101'],
                mesaj: 'FIZ102 için eksik ön koşul: FIZ101.',
              },
            ],
          }),
        }
      }
      if (url === '/api/planlar' && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body))
        return {
          ok: true,
          json: async () => ({
            id: 12,
            ogrenci_id: 3,
            donem_id: 8,
            donem_kodu: '2027-BAHAR',
            durum: body.durum,
            kaynak_oneri_id: null,
            guncelleme_zamani: '2026-12-22T12:01:00Z',
            ders_kodlari: body.ders_kodlari,
            kontrol: {
              toplam_akts: 12,
              max_akts: 30,
              kesinlestirilebilir: false,
              ihlaller: [
                {
                  kural: 'KR-01',
                  seviye: 'ENGEL',
                  ders: 'FIZ102',
                  eksik_onkosullar: ['FIZ101'],
                  mesaj: 'FIZ102 için eksik ön koşul: FIZ101.',
                },
              ],
            },
          }),
        }
      }
      return { ok: false, status: 404, json: async () => ({ error: 'Bulunamadı' }) }
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  it('AC-01: kayıtlı planı geri yükler, kural uyarısını gösterir ve taslak kaydeder', async () => {
    const wrapper = mount(DonemPlaniView)
    await flushPromises()

    expect(wrapper.text()).toContain('BIL102')
    expect(wrapper.text()).toContain('6 / 30 AKTS')

    const ekleBtn = wrapper.findAll('button').find((b) => b.text().includes('+ Ekle'))
    expect(ekleBtn).toBeDefined()
    await ekleBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('KR-01')
    expect(wrapper.text()).toContain('FIZ102 için eksik ön koşul: FIZ101.')

    const kesinlestirBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Planı Kesinleştir'))
    expect(kesinlestirBtn?.attributes('disabled')).toBeDefined()

    const taslakBtn = wrapper.findAll('button').find((b) => b.text().includes('Taslak Kaydet'))
    await taslakBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Dönem planı taslak olarak kaydedildi.')
  })
})
