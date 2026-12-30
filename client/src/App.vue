<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router'
import { baglantiyiDene, cevrimdisi } from '@/stores/baglanti'
import AppLayout from '@/components/AppLayout.vue'

const route = useRoute()
</script>

<template>
  <RouterView v-if="route.meta.herkeseAcik" />
  <AppLayout v-else>
    <div
      v-if="cevrimdisi"
      class="alert alert-warn offline-banner"
      role="status"
      data-testid="cevrimdisi-uyari"
    >
      <span>Çevrim dışısınız. AI önerisi ve kaydetme kapalı.</span>
      <button type="button" class="btn btn-secondary" @click="baglantiyiDene">Yeniden dene</button>
    </div>
    <RouterView />
  </AppLayout>
</template>

<style scoped>
.offline-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
</style>
