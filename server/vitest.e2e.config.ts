// Uçtan uca kabul testleri: gerçek PostgreSQL, gerçek oturum ve gerçek kural motoru (#40).
// Çalıştırma: npm run test:e2e  (ayrıntı: docs/test/kabul-matrisi.md)
import { defineConfig } from 'vitest/config'
import { e2eVeriTabani } from './src/e2e/veriTabani.js'

export default defineConfig({
  test: {
    include: ['src/e2e/**/*.e2e.ts'],
    globalSetup: ['./src/e2e/hazirlik.ts'],
    env: {
      DATABASE_URL: e2eVeriTabani(),
      // Dış servise istek gitmez: Gemini çağrısı testte taklit edilir, anahtar gerçek değildir.
      AI_PROVIDER: 'gemini',
      AI_API_KEY: 'e2e-sahte-anahtar',
      AI_MODEL: '',
      OTURUM_ANAHTARI: '',
      PLANLAMA_DONEMI: '2027-BAHAR',
    },
    testTimeout: 20_000,
  },
})
