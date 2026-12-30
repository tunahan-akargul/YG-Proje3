<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { baglantiyiDene, cevrimdisi } from '@/stores/baglanti'
import { sonPlaniOku } from '@/stores/sonPlan'
import { donemAdi } from '@/lib/metin'

const plan = sonPlaniOku()
const saklamaZamani = plan && new Date(plan.saklama_zamani).toLocaleString('tr-TR')

const route = useRoute()
const router = useRouter()
const deneniyor = ref(false)

async function yenidenDene() {
  deneniyor.value = true
  await baglantiyiDene()
  deneniyor.value = false
}

// Bağlantı kendiliğinden veya düğmeyle gelince kullanıcı açmak istediği sayfaya döner.
watch(
  cevrimdisi,
  (kapali) => {
    if (kapali) return
    const sonra = route.query.sonra
    // Yalnızca uygulama içi adresler; "//site" dış adrese gider.
    const icAdres = typeof sonra === 'string' && /^\/(?![/\\])/.test(sonra)
    void router.replace(icAdres ? sonra : '/')
  },
  { immediate: true },
)
</script>

<template>
  <main class="offline-page">
    <h1 class="page-title">Çevrim dışısınız</h1>
    <div class="alert alert-warn" role="status">
      Sunucuya ulaşılamıyor. AI önerisi ve kaydetme kapalı; son yüklenen planınızı
      görüntüleyebilirsiniz.
    </div>
    <button type="button" class="btn btn-primary" :disabled="deneniyor" @click="yenidenDene">
      {{ deneniyor ? 'Deneniyor…' : 'Yeniden dene' }}
    </button>

    <section v-if="plan" class="card" aria-labelledby="son-plan-baslik">
      <h2 id="son-plan-baslik">Son plan · {{ donemAdi(plan.donem_kodu) }}</h2>
      <p class="muted">
        {{ plan.takma_ad }} · {{ plan.durum === 'KESINLESTIRILDI' ? 'Kesinleştirildi' : 'Taslak' }} ·
        {{ plan.toplam_akts }} / {{ plan.max_akts }} AKTS
      </p>
      <p class="muted">Salt okunur kopya. Alındığı zaman: {{ saklamaZamani }}</p>
      <ul>
        <li v-for="ders in plan.dersler" :key="ders.kod">
          <strong>{{ ders.kod }}</strong> · {{ ders.ad }} ({{ ders.akts }} AKTS)
          <div v-if="ders.saatler.length > 0" class="muted">{{ ders.saatler.join(', ') }}</div>
        </li>
      </ul>
      <template v-if="plan.ihlaller.length > 0">
        <h3>Kural sonuçları</h3>
        <ul>
          <li v-for="(ihlal, i) in plan.ihlaller" :key="i">
            <strong>{{ ihlal.seviye }}:</strong> {{ ihlal.mesaj }}
          </li>
        </ul>
      </template>
    </section>
    <p v-else class="card muted">
      Bu cihazda kayıtlı plan yok. Plan, Dönem Planı ekranı çevrim içiyken açıldığında saklanır.
    </p>
  </main>
</template>

<style scoped>
.offline-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 1.25rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
}

.offline-page > .card,
.offline-page > .alert {
  width: 100%;
}

.card h2 {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
}

.card ul {
  margin: 0.75rem 0 0;
  padding-left: 1.1rem;
  display: grid;
  gap: 0.5rem;
}
</style>
