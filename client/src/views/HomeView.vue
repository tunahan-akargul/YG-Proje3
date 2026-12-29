<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { apiGet, type HealthResponse } from '@/api/client'
import { rolUygunMu } from '@/stores/oturum'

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
  <section class="pano-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Akademik Danışmanlık ve Ders Planlama</h1>
        <p class="page-subtitle">
          Ders geçmişinizi inceleyin, dönem planınızı oluşturun ve kural motoruyla doğrulayın.
        </p>
      </div>
    </div>

    <div class="quick-grid">
      <RouterLink v-if="rolUygunMu(['OGRENCI'])" to="/akademik-gecmis" class="card quick-card">
        <h2>Akademik Geçmiş</h2>
        <p>Tamamlanan, kalınan ve planlanan dersleri toplam AKTS ve GNO ile görüntüleyin.</p>
        <span class="quick-link">Ekrana git →</span>
      </RouterLink>

      <RouterLink v-if="rolUygunMu(['OGRENCI'])" to="/donem-plani" class="card quick-card">
        <h2>Dönem Planı</h2>
        <p>
          Dönem seçin, ders ekleyin/çıkarın, deterministik kural uyarılarını görün ve kaydedin.
        </p>
        <span class="quick-link">Planı düzenle →</span>
      </RouterLink>

      <RouterLink v-if="rolUygunMu(['OGRENCI'])" to="/ai-oneriler" class="card quick-card">
        <h2>AI Öneriler</h2>
        <p>
          Hedeflerinize göre gerekçeli ders tavsiyeleri alın; kabul edin, düzenleyin veya reddedin.
        </p>
        <span class="quick-link">Önerilere git →</span>
      </RouterLink>

      <RouterLink v-if="rolUygunMu(['DANISMAN'])" to="/danisman" class="card quick-card">
        <h2>Danışman Görünümü</h2>
        <p>Atanmış öğrencilerin geçmişini, aktif planını ve kural durumunu salt-okunur inceleyin.</p>
        <span class="quick-link">Görünümü aç →</span>
      </RouterLink>
    </div>

    <div class="card status-card">
      <h2>Sistem Durumu</h2>
      <ul class="status-list">
        <li>API: {{ error ? 'ulaşılamıyor' : health ? 'çalışıyor' : 'kontrol ediliyor…' }}</li>
        <li v-if="health">Veri tabanı: {{ health.database === 'up' ? 'bağlı' : 'bağlı değil' }}</li>
      </ul>
      <p v-if="error" class="error">{{ error }}</p>
    </div>
  </section>
</template>

<style scoped>
.pano-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 1rem;
}

.quick-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  text-decoration: none;
  transition:
    border-color 0.15s ease,
    transform 0.15s ease;
}

.quick-card:hover {
  border-color: var(--brand-accent);
  transform: translateY(-2px);
}

.quick-card h2 {
  margin: 0;
  font-size: 1.05rem;
  color: var(--text-primary);
}

.quick-card p {
  margin: 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
  flex: 1;
}

.quick-link {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--brand-accent);
}

.status-card h2 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}

.status-list {
  margin: 0;
  padding-left: 1.25rem;
  color: var(--text-secondary);
}

.error {
  margin: 0.75rem 0 0;
  color: var(--danger-text);
}
</style>
