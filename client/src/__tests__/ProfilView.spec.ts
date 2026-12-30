import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ProfilView from '../views/ProfilView.vue'
import { varsayilanDonemKodu } from '../lib/donem'

const profil = {
  id: 3,
  takma_ad: 'ogr_cem',
  sinif: 1,
  hedef: 'Oyun geliştirmeyi öğrenmek',
  ilgi_alanlari: ['programlama'],
  danisman_id: 2,
}
const fetchMock = vi.fn()
const giden = () => fetchMock.mock.calls.filter(([, o]) => o?.method === 'PUT')
const govde = () => JSON.parse(giden()[0]![1].body)

async function ac() {
  const w = mount(ProfilView)
  await flushPromises()
  return w
}
async function kaydet(w: Awaited<ReturnType<typeof ac>>) {
  await w.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (_url: string, o?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () =>
      o?.method === 'PUT' ? { ...profil, ...JSON.parse(String(o.body)) } : [profil],
  }))
  vi.stubGlobal('fetch', fetchMock)
})

describe('ProfilView (FR-01)', () => {
  it('profili doldurur, değişikliği kaydeder ve danışmanı göndermez', async () => {
    const w = await ac()
    expect((w.find('#profil-takma-ad').element as HTMLInputElement).value).toBe('ogr_cem')
    await w.find('#profil-sinif').setValue(2)
    await w.find('#profil-hedef').setValue('  Veri bilimci olmak istiyorum  ')
    await w.find('#profil-ilgi').setValue('veri')
    await kaydet(w)
    expect(giden()[0]![0]).toBe('/api/ogrenciler/3')
    expect(govde()).toEqual({
      takma_ad: 'ogr_cem',
      sinif: 2,
      hedef: 'Veri bilimci olmak istiyorum',
      ilgi_alanlari: ['programlama', 'veri'],
    })
    expect(w.find('[role=status]').text()).toContain('kaydedildi')
  })

  it.each([
    [9, false],
    [10, true],
    [500, true],
    [501, false],
  ])('%i karakterlik hedef → gönderilir: %s (FR-01.2)', async (uzunluk, gider) => {
    const w = await ac()
    await w.find('#profil-hedef').setValue('a'.repeat(uzunluk))
    await kaydet(w)
    expect(giden()).toHaveLength(gider ? 1 : 0)
    expect(w.text().includes('Hedef 10–500 karakter olmalıdır.')).toBe(!gider)
  })

  it('ilgi alanı çıkarır, aynısını iki kez eklemez, sınırı aşanı reddeder', async () => {
    const w = await ac()
    const ekle = async (m: string) => {
      await w.find('#profil-ilgi').setValue(m)
      await w.find('#profil-ilgi').trigger('keydown.enter')
    }
    await ekle('Programlama')
    expect(w.findAll('.ilgi-listesi li')).toHaveLength(1)
    await w.find('.ilgi-listesi button').trigger('click')
    expect(w.findAll('.ilgi-listesi li')).toHaveLength(0)
    for (let i = 0; i < 11; i++) await ekle(`alan ${i}`)
    expect(w.findAll('.ilgi-listesi li')).toHaveLength(10)
    expect(w.text()).toContain('En fazla 10 ilgi alanı ekleyebilirsiniz.')
  })

  it('sunucu hatasında yazılanı korur', async () => {
    const w = await ac()
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Sunucu hatası.' }),
    })
    await w.find('#profil-hedef').setValue('Yeni bir hedef yazdım')
    await kaydet(w)
    expect(w.find('[role=alert]').text()).toBe('Sunucu hatası.')
    expect((w.find('#profil-hedef').element as HTMLTextAreaElement).value).toBe(
      'Yeni bir hedef yazdım',
    )
  })
})

describe('varsayılan dönem (K-02)', () => {
  const d = (kod: string, planlama?: boolean) => ({
    id: 1,
    kod,
    yil: 2027,
    tip: 'BAHAR' as const,
    sira: 1,
    planlama,
  })
  it('işaretli dönemi, yoksa son dönemi seçer', () => {
    expect(varsayilanDonemKodu([d('2027-BAHAR', true), d('2027-GUZ')])).toBe('2027-BAHAR')
    expect(varsayilanDonemKodu([d('2027-BAHAR'), d('2027-GUZ')])).toBe('2027-GUZ')
    expect(varsayilanDonemKodu([])).toBe('')
  })
})
