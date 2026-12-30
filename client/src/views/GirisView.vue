<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { girisYap } from '@/stores/oturum'

const route = useRoute()
const router = useRouter()

const kullaniciAdi = ref('')
const parola = ref('')
const gonderiliyor = ref(false)
const hata = ref<string | null>(null)

async function gonder() {
  gonderiliyor.value = true
  hata.value = null
  try {
    await girisYap(kullaniciAdi.value.trim(), parola.value)
    const sonra = route.query.sonra
    // Yalnızca uygulama içi yol kabul edilir; '//site' gibi dış adreslere yönlendirilmez.
    const icYol = typeof sonra === 'string' && /^\/(?![/\\])/.test(sonra)
    await router.replace(icYol ? sonra : '/')
  } catch (err) {
    hata.value =
      err instanceof ApiError && err.status === 401
        ? err.message
        : 'Giriş yapılamadı. Sunucuya ulaşılamıyor olabilir, lütfen tekrar deneyin.'
    parola.value = ''
  } finally {
    gonderiliyor.value = false
  }
}
</script>

<template>
  <main class="giris-sayfasi">
    <form class="card giris-karti" @submit.prevent="gonder">
      <div class="marka">
        <span class="marka-isareti" aria-hidden="true">AP</span>
        <div>
          <strong>Akademik Planlayıcı</strong>
          <span>Ders planı, kural denetimi ve AI önerileri</span>
        </div>
      </div>
      <h1>Giriş yap</h1>

      <label for="kullanici-adi">Kullanıcı adı</label>
      <input
        id="kullanici-adi"
        v-model="kullaniciAdi"
        autocomplete="username"
        autocapitalize="none"
        required
      />

      <label for="parola">Parola</label>
      <input
        id="parola"
        v-model="parola"
        type="password"
        autocomplete="current-password"
        required
      />

      <p v-if="hata" class="hata" role="alert">{{ hata }}</p>
      <button type="submit" class="btn btn-primary" :disabled="gonderiliyor">
        {{ gonderiliyor ? 'Giriş yapılıyor…' : 'Giriş yap' }}
      </button>
    </form>
  </main>
</template>

<style scoped>
.giris-sayfasi {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1rem;
}

.giris-karti {
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
}

h1 {
  margin: 0;
  font-size: 1.4rem;
}

.marka {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--border-subtle);
}

.marka-isareti {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 8px;
  background: var(--brand-primary);
  color: #ffffff;
  font-weight: 700;
}

.marka div {
  display: flex;
  flex-direction: column;
}

.marka div span {
  font-size: 0.85rem;
  color: var(--text-secondary);
}

label {
  margin: 0.6rem 0 0.3rem;
  font-size: 0.88rem;
  font-weight: 600;
}

input {
  min-height: 44px;
  padding: 0 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-primary);
}

button {
  margin-top: 1.25rem;
}

.hata {
  margin: 1rem 0 0;
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--danger-bg);
  color: var(--danger-text);
  font-size: 0.88rem;
}
</style>
