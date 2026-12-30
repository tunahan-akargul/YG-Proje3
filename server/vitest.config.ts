import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Derlemeden sonra dist/ içinde kalan test kopyaları çalıştırılmaz.
    include: ['src/**/*.test.ts'],
    setupFiles: ['./src/__tests__/kurulum.ts'],
  },
})
