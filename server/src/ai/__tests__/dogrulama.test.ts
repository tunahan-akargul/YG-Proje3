import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { aiCiktiSemasi, aiYanitiniDogrula, type DogrulamaBaglami } from '../dogrulama.js'

const analizDizini = path.resolve(import.meta.dirname, '../../../../docs/analiz')
const oku = (dosya: string) => JSON.parse(readFileSync(path.join(analizDizini, dosya), 'utf8'))

const katalog = oku('veri/ders_katalogu.json').dersler
const donemler = oku('veri/donemler.json').map((d: any, i: number) => ({
  kod: d.kod,
  tip: d.ad,
  sira: i + 1,
}))
const ornekCikti = oku('sema/ornek_ai_cikti.json')

const baglam = (ogrenciId: string, mevcut_plan_kodlari: string[] = []): DogrulamaBaglami => ({
  ogrenci_kayitlari: oku('veri/ogrenciler.json')
    .ogrenciler.find((o: any) => o.id === ogrenciId)
    .kayitlar.map((k: any) => ({
      ders_kodu: k.ders_kodu,
      donem_kodu: k.donem,
      harf_notu: k.harf_notu,
    })),
  katalog,
  donemler,
  donem_kodu: '2027-BAHAR',
  mevcut_plan_kodlari,
})

const oge = (ders_kodu: string, oncelik: number) => ({
  ders_kodu,
  oncelik,
  gerekce: `${ders_kodu} hedefinizle doğrudan ilişkili bir derstir.`,
  kullanilan_girdiler: ['hedef'],
})
const cikti = (kodlar: string[], ek: object = {}) => ({
  oneriler: kodlar.map((k, i) => oge(k, i + 1)),
  genel_gerekce: 'Hedefinize uygun dersler önceliklendirildi.',
  belirsizlik: 'DUSUK',
  ...ek,
})

function dogrula(yanit: unknown, b: DogrulamaBaglami) {
  const sonuc = aiYanitiniDogrula(JSON.stringify(yanit), b)
  if (!sonuc.gecerli) throw new Error(JSON.stringify(sonuc.sorunlar))
  return sonuc.oneri
}
const durumlar = (oneri: ReturnType<typeof dogrula>) =>
  Object.fromEntries(oneri.detaylar.map((d) => [d.onerilen_kod, d.kural_durumu]))

function sadelestir(dugum: any): any {
  if (Array.isArray(dugum)) return dugum.map(sadelestir)
  if (dugum === null || typeof dugum !== 'object') return dugum
  const atilacak = ['$schema', '$id', 'title', 'description', ...(dugum.enum ? ['type'] : [])]
  return Object.fromEntries(
    Object.entries(dugum)
      .filter(([k]) => typeof dugum[k] === 'object' || !atilacak.includes(k))
      .map(([k, v]) => [k, k === 'required' ? [...(v as string[])].sort() : sadelestir(v)]),
  )
}

describe('AI çıktı şeması (FR-06.2, AC-14)', () => {
  it('zod şeması docs/analiz/sema/ai_cikti.schema.json ile eşdeğerdir', () => {
    expect(sadelestir(z.toJSONSchema(aiCiktiSemasi))).toEqual(
      sadelestir(oku('sema/ai_cikti.schema.json')),
    )
  })

  it.each([
    ['JSON olmayan metin', 'Elbette! BIL304 dersini öneririm.'],
    ['kod bloğuna sarılmış JSON', '```json\n{}\n```'],
    ['null', 'null'],
    ['eksik zorunlu alan', JSON.stringify({ oneriler: [], belirsizlik: 'DUSUK' })],
    ['şemada olmayan alan', JSON.stringify(cikti(['BIL304'], { kesin_karar: true }))],
    ['geçersiz belirsizlik', JSON.stringify(cikti(['BIL304'], { belirsizlik: 'YOK' }))],
    ['bozuk ders kodu', JSON.stringify(cikti(['bil304']))],
    ['8 öğeden uzun liste', JSON.stringify({ ...cikti([]), oneriler: Array(9).fill(oge('BIL304', 1)) })],
    [
      'boş kullanılan girdiler',
      JSON.stringify({ ...cikti([]), oneriler: [{ ...oge('BIL304', 1), kullanilan_girdiler: [] }] }),
    ],
  ])('%s reddedilir', (_ad, ham) => {
    const sonuc = aiYanitiniDogrula(ham, baglam('OGR-001'))
    expect(sonuc).toMatchObject({ gecerli: false, hata_kodu: 'SEMA' })
    expect(sonuc).not.toHaveProperty('oneri')
  })

  it('red sonucu ham AI metnini taşımaz', () => {
    const sonuc = aiYanitiniDogrula(
      JSON.stringify(cikti(['BIL304'], { belirsizlik: 'GIZLI-METIN' })),
      baglam('OGR-001'),
    )
    expect(sonuc).toEqual({
      gecerli: false,
      hata_kodu: 'SEMA',
      sorunlar: [{ yol: 'belirsizlik', kod: 'invalid_value' }],
    })
  })
})

describe('AI önerisinin kural denetimi (FR-05.4, FR-07.2, AC-05)', () => {
  it('örnek çıktı OGR-001 için tümüyle uygundur', () => {
    const oneri = dogrula(ornekCikti, baglam('OGR-001'))
    expect(durumlar(oneri)).toEqual({ BIL304: 'UYGUN', BIL308: 'UYGUN', BIL302: 'UYGUN' })
    expect(oneri).toMatchObject({ durum: 'BEKLIYOR', tumunu_kabul_edilebilir: true })
    expect(oneri.kontrol.toplam_akts).toBe(17)
    expect(oneri.ogrenme_onerileri).toEqual(ornekCikti.ogrenme_onerileri)
  })

  it('ön koşulu eksik öneri ENGEL olur ve diğer öğeleri etkilemez', () => {
    const oneri = dogrula(cikti(['FIZ102', 'BIL102']), baglam('OGR-003'))
    expect(durumlar(oneri)).toEqual({ FIZ102: 'ENGEL', BIL102: 'UYGUN' })
    expect(oneri.detaylar[0]!.kural_ihlalleri).toEqual([
      expect.objectContaining({ kural: 'KR-01', seviye: 'ENGEL', eksik_onkosullar: ['FIZ101'] }),
    ])
  })

  it('daha önce geçilmiş ders ENGEL olur', () => {
    const oneri = dogrula(cikti(['BIL307']), baglam('OGR-001'))
    expect(oneri.detaylar[0]!.kural_ihlalleri.map((i) => i.kural)).toContain('KR-06')
    expect(oneri.durum).toBe('BOS')
  })

  it('AKTS sınırını aşan öğe UYARI alır ve toplu kabul kapanır', () => {
    const oneri = dogrula(
      cikti(['MAT102', 'MAT104', 'BIL204', 'ING102', 'FIZ102']),
      baglam('OGR-002'),
    )
    expect(durumlar(oneri)).toEqual({
      MAT102: 'UYGUN',
      MAT104: 'UYGUN',
      BIL204: 'UYGUN',
      ING102: 'UYGUN',
      FIZ102: 'UYARI',
    })
    expect(oneri.detaylar[4]!.kural_ihlalleri).toEqual([
      expect.objectContaining({ kural: 'KR-02', seviye: 'UYARI' }),
    ])
    expect(oneri.kontrol).toMatchObject({ toplam_akts: 25, max_akts: 24 })
    expect(oneri.tumunu_kabul_edilebilir).toBe(false)
  })

  it('mevcut plan AKTS toplamına katılır', () => {
    const oneri = dogrula(
      cikti(['FIZ102']),
      baglam('OGR-002', ['MAT102', 'MAT104', 'BIL204', 'ING102']),
    )
    expect(durumlar(oneri)).toEqual({ FIZ102: 'UYARI' })
    expect(oneri.tumunu_kabul_edilebilir).toBe(false)
  })

  it('saatleri çakışan önerilerde düşük öncelikli olan UYARI alır', () => {
    const oneri = dogrula(cikti(['BIL304', 'BIL306']), baglam('OGR-001'))
    expect(durumlar(oneri)).toEqual({ BIL304: 'UYGUN', BIL306: 'UYARI' })
    expect(oneri.detaylar[1]!.kural_ihlalleri).toEqual([
      expect.objectContaining({ kural: 'KR-04', seviye: 'UYARI' }),
    ])
    expect(oneri.tumunu_kabul_edilebilir).toBe(false)
  })

  it('planda zaten olan ders yeniden eklenemez', () => {
    const oneri = dogrula(cikti(['BIL304']), baglam('OGR-001', ['BIL304']))
    expect(oneri.detaylar[0]).toMatchObject({ kural_durumu: 'ENGEL' })
    expect(oneri.detaylar[0]!.kural_ihlalleri.map((i) => i.kural)).toEqual(['KR-07'])
  })

  it('katalog dışı ders kodu öneriden çıkarılır', () => {
    const oneri = dogrula(
      cikti(['BIL999', 'BIL304'], {
        ogrenme_onerileri: [
          { baslik: 'Proje', aciklama: 'Küçük bir proje yapın.', ilgili_ders: 'BIL998' },
        ],
      }),
      baglam('OGR-001'),
    )
    expect(oneri.detaylar.map((d) => d.onerilen_kod)).toEqual(['BIL304'])
    expect(oneri.katalog_disi_kodlar).toEqual(['BIL999'])
    expect(oneri.ogrenme_onerileri).toEqual([
      { baslik: 'Proje', aciklama: 'Küçük bir proje yapın.' },
    ])
  })

  it('tekrarlanan dersin öncelikli olanı kalır, öğeler önceliğe göre sıralanır', () => {
    const oneri = dogrula(
      { ...cikti([]), oneriler: [oge('BIL304', 3), oge('BIL308', 2), oge('BIL304', 1)] },
      baglam('OGR-001'),
    )
    expect(oneri.detaylar.map((d) => [d.onerilen_kod, d.oncelik])).toEqual([
      ['BIL304', 1],
      ['BIL308', 2],
    ])
  })

  it.each([
    ['boş liste', []],
    ['yalnızca katalog dışı kod', ['BIL999']],
    ['yalnızca engelli ders', ['FIZ102']],
  ])('%s BOS öneri sayılır', (_ad, kodlar) => {
    const oneri = dogrula(cikti(kodlar), baglam('OGR-003'))
    expect(oneri).toMatchObject({ durum: 'BOS', tumunu_kabul_edilebilir: false })
  })
})
