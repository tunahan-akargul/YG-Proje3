<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { apiGet, type HealthResponse } from '@/api/client'

const health = ref<HealthResponse | null>(null)
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    health.value = await apiGet<HealthResponse>('/health')
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Bilinmeyen hata'
  }
})
</script>

<template>
  <section>
    <h1>Akademik Danışmanlık ve Ders Planlama</h1>
    <p>Proje iskeleti çalışıyor. Sistem durumu:</p>
    <ul>
      <li>API: {{ error ? 'ulaşılamıyor' : health ? 'çalışıyor' : 'kontrol ediliyor…' }}</li>
      <li v-if="health">Veri tabanı: {{ health.database === 'up' ? 'bağlı' : 'bağlı değil' }}</li>
    </ul>
    <p v-if="error" class="error">{{ error }}</p>
  </section>
</template>

<style scoped>
.error {
  color: #b00020;
}
</style>
