import { createApp } from 'vue'
import { createPinia } from 'pinia'

import './assets/main.css'
import App from './App.vue'
import router from './router'
import { oturumBitinceCagir } from './api/client'
import { kullanici } from './stores/oturum'

const app = createApp(App)

app.use(createPinia())
app.use(router)

// Oturum 8 saat sonra biter; sayfa açıkken biterse kullanıcı giriş sayfasına alınır.
oturumBitinceCagir(() => {
  kullanici.value = null
  void router.push({ name: 'giris', query: { sonra: router.currentRoute.value.fullPath } })
})

app.mount('#app')
