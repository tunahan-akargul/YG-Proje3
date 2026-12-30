import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { VitePWA } from 'vite-plugin-pwa'

// /api ile başlayan istekler backend'e yönlendirilir; böylece API anahtarları
// yalnızca sunucuda kalır (NFR-02).
const proxy = { '/api': 'http://localhost:3000' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Akademik Danışmanlık ve Ders Planlama',
        short_name: 'Akademik Plan',
        description: 'Ders geçmişi, dönem planı ve gerekçeli AI ders tavsiyeleri.',
        lang: 'tr',
        start_url: '/',
        display: 'standalone',
        theme_color: '#1e3a8a',
        background_color: '#f8fafc',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Yalnızca uygulama kabuğu önbelleğe alınır. API yanıtları alınmaz: ortak bilgisayarda
        // bir öğrencinin verisi sonraki kullanıcıya önbellekten gösterilmemelidir.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy,
  },
  preview: { proxy },
})
