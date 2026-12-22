import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import AkademikGecmisView from '../views/AkademikGecmisView.vue'
import { routes } from '../router'

const mockOgrenciler = [
  {
    id: 2,
    takma_ad: 'ogr_bora',
    sinif: 2,
    hedef: 'Ortalamamı yükseltmek istiyorum',
    ilgi_alanlari: ['programlama'],
    danisman_id: 1,
  },
]

const mockGecmis = {
  ogrenci: {
    id: 2,
    takma_ad: 'ogr_bora',
    sinif: 2,
    hedef: 'Ortalamamı yükseltmek istiyorum',
    ilgi_alanlari: ['programlama'],
  },
  ozet: {
    gno: 1.28,
    tamamlanan_akts: 41,
    max_akts: 24,
    planlanan_akts: 6,
    toplam_ders_sayisi: 11,
    gecilen_ders_sayisi: 8,
    kalinan_ders_sayisi: 3,
  },
  donemler: [
    {
      donem_kodu: '2025-GUZ',
      yil: 2025,
      tip: 'GUZ',
      sira: 1,
      toplam_akts: 6,
      dersler: [
        {
          ders_kodu: 'FIZ101',
          ders_adi: 'Fizik I',
          akts: 6,
          tur: 'ZORUNLU',
          harf_notu: 'FF',
          durum: 'KALDI',
          son_not_mu: false,
          gecerli_not: 'DC',
          gecerli_durum: 'GECTI',
        },
      ],
    },
    {
      donem_kodu: '2026-GUZ',
      yil: 2026,
      tip: 'GUZ',
      sira: 3,
      toplam_akts: 6,
      dersler: [
        {
          ders_kodu: 'FIZ101',
          ders_adi: 'Fizik I',
          akts: 6,
          tur: 'ZORUNLU',
          harf_notu: 'DC',
          durum: 'GECTI',
          son_not_mu: true,
          gecerli_not: 'DC',
          gecerli_durum: 'GECTI',
        },
      ],
    },
  ],
  planlanan_donemler: [
    {
      plan_id: 10,
      donem_kodu: '2027-BAHAR',
      durum: 'TASLAK',
      guncelleme_zamani: '2026-12-22T10:00:00Z',
      toplam_akts: 6,
      dersler: [{ kod: 'MAT102', ad: 'Matematik II', akts: 6, tur: 'ZORUNLU' }],
    },
  ],
}

describe('AkademikGecmisView (#14)', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/ogrenciler') {
          return { ok: true, json: async () => mockOgrenciler }
        }
        if (url === '/api/ogrenciler/2/gecmis') {
          return { ok: true, json: async () => mockGecmis }
        }
        return { ok: false, status: 404, json: async () => ({ error: 'Bulunamadı' }) }
      }),
    )
  })

  it('örnek öğrenci için özet AKTS/GNO, ders durumları ve planlanan dersleri listeler', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/akademik-gecmis')
    await router.isReady()

    const wrapper = mount(AkademikGecmisView, { global: { plugins: [router] } })
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('1.28')
    expect(text).toContain('41')
    expect(text).toContain('24 AKTS')
    expect(text).toContain('FIZ101')
    expect(text).toContain('GEÇTİ (DC)')
    expect(text).toContain('KALDI')
    expect(text).toContain('Önceki deneme')
    expect(text).toContain('Planlanan Dersler')
    expect(text).toContain('MAT102')
  })
})
