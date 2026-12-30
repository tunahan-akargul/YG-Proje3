import { expect, it } from 'vitest'
import { tutarlilik } from './calistir.js'

it.each([
  [[['A', 'B'], ['B', 'A']], 1],
  [[['A'], ['B']], 0],
  [[['A', 'B'], ['A', 'C']], 0.33],
  [[[], []], 1],
  [[['A']], null], // tek yanıtla tutarlılık ölçülemez
])('öneri kümeleri %j için tutarlılık %s', (kumeler, beklenen) => {
  expect(tutarlilik(kumeler)).toBe(beklenen)
})
