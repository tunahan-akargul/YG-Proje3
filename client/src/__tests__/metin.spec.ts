import { expect, it } from 'vitest'
import { donemAdi, girdiMetni, saatMetni } from '../lib/metin'

it('kodları okunur metne çevirir, bilinmeyeni olduğu gibi bırakır', () => {
  expect([donemAdi('2027-GUZ'), donemAdi('2027-BAHAR'), donemAdi('x')]).toEqual([
    '2027 Güz',
    '2027 Bahar',
    'x',
  ])
  expect(saatMetni({ gun: 'CAR', baslangic: '09:00', bitis: '12:00' })).toBe('Çarşamba 09:00–12:00')
  expect(
    ['hedef', 'ilgi:yapay-zeka', 'tamamlanan:BIL307', 'kalinan:MAT102', 'kisit:max_akts', 'yeni:x'].map(
      girdiMetni,
    ),
  ).toEqual([
    'Hedefiniz',
    'İlgi: yapay zeka',
    'Tamamlanan: BIL307',
    'Kalınan: MAT102',
    'AKTS sınırı',
    'yeni:x',
  ])
})
