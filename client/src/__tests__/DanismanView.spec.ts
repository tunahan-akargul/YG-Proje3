import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import DanismanView from '../views/DanismanView.vue'

const ogrenci = (id: number, takma_ad: string, ek: object) => ({
  id,
  takma_ad,
  sinif: 2,
  gno: 2.13,
  aktif_plan: null,
  engel_sayisi: null,
  ...ek,
})
const plan = { id: 9, donem_kodu: '2027-BAHAR', durum: 'TASLAK' }

const yanitlar: Record<string, unknown> = {
  '/api/danismanlar': [
    { id: 1, takma_ad: 'dan_aksoy' },
    { id: 2, takma_ad: 'dan_yildiz' },
  ],
  '/api/danismanlar/1/ogrenciler': {
    danisman: { id: 1, takma_ad: 'dan_aksoy' },
    ogrenciler: [
      ogrenci(2, 'ogr_bora', { gno: 1.28, aktif_plan: plan, engel_sayisi: 1 }),
      ogrenci(5, 'ogr_ece', {}),
    ],
  },
  '/api/danismanlar/2/ogrenciler': {
    danisman: { id: 2, takma_ad: 'dan_yildiz' },
    ogrenciler: [ogrenci(3, 'ogr_cem', {})],
  },
  '/api/danismanlar/1/ogrenciler/2': {
    ogrenci: { id: 2, takma_ad: 'ogr_bora', sinif: 2, hedef: 'Ortalama yükseltmek', ilgi_alanlari: [] },
    gno: 1.28,
    aktif_plan: {
      ...plan,
      guncelleme_zamani: '2026-12-28T10:00:00Z',
      dersler: [{ kod: 'MAT102', ad: 'Matematik II', akts: 6, tur: 'ZORUNLU' }],
      kontrol: {
        toplam_akts: 25,
        max_akts: 24,
        kesinlestirilebilir: false,
        ihlaller: [
          { kural: 'KR-02', seviye: 'ENGEL', mesaj: 'Toplam 25 AKTS, sınırınız 24 AKTS.' },
        ],
      },
    },
    oneriler: [
      {
        id: 5,
        donem_kodu: '2027-BAHAR',
        durum: 'DUZENLENDI',
        hata_kodu: null,
        genel_gerekce: 'Kalınan dersler önceliklendirildi.',
        belirsizlik: 'DUSUK',
        belirsizlik_nedeni: null,
        uyarilar: [],
        model_adi: 'test-model',
        model_surumu: '1',
        prompt_surumu: 'prompt_v1',
        olusturma_zamani: '2026-12-28T09:00:00Z',
        karar_zamani: '2026-12-28T09:05:00Z',
        detaylar: [
          {
            id: 1,
            onerilen_kod: 'MAT102',
            ders_adi: 'Matematik II',
            akts: 6,
            oncelik: 1,
            gerekce: 'Daha önce kaldığınız zorunlu derstir.',
            kullanilan_girdiler: ['kalinan:MAT102'],
            kural_durumu: 'UYGUN',
            kural_ihlalleri: [],
            kullanici_karari: 'KABUL',
          },
        ],
      },
    ],
  },
  '/api/ogrenciler/2/gecmis': {
    ogrenci: { id: 2, takma_ad: 'ogr_bora', sinif: 2, hedef: '', ilgi_alanlari: [] },
    ozet: {
      gno: 1.28,
      tamamlanan_akts: 41,
      max_akts: 24,
      planlanan_akts: 6,
      toplam_ders_sayisi: 1,
      gecilen_ders_sayisi: 1,
      kalinan_ders_sayisi: 0,
    },
    donemler: [
      {
        donem_kodu: '2025-GUZ',
        yil: 2025,
        tip: 'GUZ',
        sira: 5,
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
    ],
    planlanan_donemler: [],
  },
}

const istek = vi.fn<(url: string, secenekler?: RequestInit) => Promise<unknown>>(async (url) =>
  url in yanitlar
    ? { ok: true, json: async () => yanitlar[url] }
    : { ok: false, status: 403, json: async () => ({ error: 'Bu öğrenci size atanmamış.' }) },
)

async function ekraniAc() {
  const ekran = mount(DanismanView)
  await flushPromises()
  return ekran
}
type Ekran = Awaited<ReturnType<typeof ekraniAc>>
async function tikla(ekran: Ekran, metin: string) {
  await ekran
    .findAll('button')
    .find((b) => b.text() === metin || b.attributes('aria-label') === metin)!
    .trigger('click')
  await flushPromises()
}

describe('DanismanView (#39)', () => {
  beforeEach(() => {
    istek.mockClear()
    vi.stubGlobal('fetch', istek)
  })

  it('atanmış öğrencileri listeler ve ENGEL olanı işaretler', async () => {
    const ekran = await ekraniAc()
    const satirlar = ekran.findAll('.ogrenci-satiri')
    expect(satirlar).toHaveLength(2)
    expect(satirlar[0]!.text()).toContain('ogr_bora')
    expect(satirlar[0]!.text()).toContain('⛔ 1 ENGEL')
    expect(satirlar[0]!.classes()).toContain('riskli')
    expect(satirlar[1]!.text()).toContain('Plan yok')
    expect(satirlar[1]!.classes()).not.toContain('riskli')
  })

  it('detayda geçmişi, planı, kural sonuçlarını ve öğrenci kararını gösterir', async () => {
    const ekran = await ekraniAc()
    await tikla(ekran, 'ogr_bora detayını incele')
    const detay = () => ekran.get('[data-test="ogrenci-detayi"]').text()
    expect(detay()).toContain('FIZ101')
    expect(detay()).toContain('Geçerli son not: DC')

    await tikla(ekran, 'Aktif Plan ve Kural Sonuçları')
    expect(detay()).toContain('MAT102')
    expect(detay()).toContain('KR-02')

    await tikla(ekran, 'AI Öneri Geçmişi')
    expect(detay()).toContain('AI tavsiyesidir')
    expect(detay()).toContain('Düzenlendi')
    expect(detay()).toContain('test-model')
    expect(detay()).toContain('Öğrenci: Kabul')
  })

  it('yalnızca okuma isteği gönderir ve düzenleme öğesi içermez', async () => {
    const ekran = await ekraniAc()
    await tikla(ekran, 'ogr_bora detayını incele')
    for (const sekme of ['Aktif Plan ve Kural Sonuçları', 'AI Öneri Geçmişi']) {
      await tikla(ekran, sekme)
      expect(ekran.findAll('input, textarea, form, a')).toHaveLength(0)
      expect(ekran.findAll('button').map((b) => b.text())).toEqual([
        'İncele',
        'İncele',
        'Akademik Geçmiş',
        'Aktif Plan ve Kural Sonuçları',
        'AI Öneri Geçmişi',
      ])
    }
    expect(istek.mock.calls.every(([, secenekler]) => secenekler === undefined)).toBe(true)
  })

  it('danışman değişince önceki öğrencinin detayı kapanır', async () => {
    const ekran = await ekraniAc()
    await tikla(ekran, 'ogr_bora detayını incele')
    await ekran.get('#danisman-sec').setValue(2)
    await flushPromises()
    expect(ekran.text()).toContain('ogr_cem')
    expect(ekran.text()).not.toContain('ogr_bora')
    expect(ekran.find('[data-test="ogrenci-detayi"]').exists()).toBe(false)
  })

  it.each([
    ['detay', '/api/danismanlar/1/ogrenciler/2'],
    ['liste', '/api/danismanlar/1/ogrenciler'],
  ])('eski %s isteğinin geç gelen hatası yeni veriyi gizlemez', async (tur, yavasYol) => {
    const ekran = await ekraniAc()
    let reddet!: (e: Error) => void
    const asil = istek.getMockImplementation()!
    let bekletildi = false
    istek.mockImplementation((url) => {
      if (url !== yavasYol || bekletildi) return asil(url)
      bekletildi = true
      return new Promise((_, red) => (reddet = red))
    })
    try {
      if (tur === 'liste') {
        for (const id of [2, 1, 2, 1]) await ekran.get('#danisman-sec').setValue(id)
      } else {
        await tikla(ekran, 'ogr_bora detayını incele')
        await tikla(ekran, 'ogr_bora detayını incele')
      }
      await flushPromises()
      expect(bekletildi).toBe(true)
      reddet(new Error('geç hata'))
      await flushPromises()
      expect(ekran.find('[role="alert"]').exists()).toBe(false)
      expect(ekran.text()).toContain('ogr_bora')
      expect(ekran.find('[data-test="ogrenci-detayi"]').exists()).toBe(tur === 'detay')
    } finally {
      istek.mockImplementation(asil)
    }
  })

  it('detay isteği reddedilirse hata gösterir', async () => {
    const ekran = await ekraniAc()
    await tikla(ekran, 'ogr_ece detayını incele')
    expect(ekran.get('[role="alert"]').text()).toBe('Bu öğrenci size atanmamış.')
    expect(ekran.find('[data-test="ogrenci-detayi"]').exists()).toBe(false)
  })
})
