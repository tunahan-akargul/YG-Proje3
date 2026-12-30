<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { apiGet, type AkademikGecmisYaniti, type HealthResponse } from '@/api/client'
import { donemAdi } from '@/lib/metin'
import { kullanici, rolUygunMu } from '@/stores/oturum'

const health = ref<HealthResponse | null>(null)
const error = ref<string | null>(null)
const gecmis = ref<AkademikGecmisYaniti | null>(null)
const sonPlan = computed(() => gecmis.value?.planlanan_donemler[0] ?? null)

async function ozetiYukle() {
  const id = kullanici.value?.ogrenci_id
  if (!id) return
  // Özet yüklenemezse pano kısayollarla çalışmaya devam eder; ayrıntılı hata ilgili ekrandadır.
  const yanit = await apiGet<AkademikGecmisYaniti>(`/ogrenciler/${id}/gecmis`).catch(() => null)
  if (yanit?.ozet) gecmis.value = yanit
}

onMounted(async () => {
  void ozetiYukle()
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
          {{
            rolUygunMu(['OGRENCI'])
              ? 'Geçmişinizi inceleyin, dönem planınızı hazırlayın ve kurallara uygunluğunu görün.'
              : 'Size atanmış öğrencilerin geçmişini ve planlarını inceleyin.'
          }}
        </p>
      </div>
    </div>

    <template v-if="gecmis">
      <div class="card hedef-karti">
        <div>
          <h2>Hedefiniz</h2>
          <p>{{ gecmis.ogrenci.hedef }}</p>
        </div>
        <RouterLink to="/profil" class="btn btn-secondary">Profili düzenle</RouterLink>
      </div>

      <dl class="ozet-grid">
        <div class="card">
          <dt>GNO</dt>
          <dd>{{ gecmis.ozet.gno?.toFixed(2) ?? '—' }}</dd>
        </div>
        <div class="card">
          <dt>Tamamlanan AKTS</dt>
          <dd>{{ gecmis.ozet.tamamlanan_akts }}</dd>
        </div>
        <div class="card">
          <dt>Dönem AKTS sınırı</dt>
          <dd>{{ gecmis.ozet.max_akts }}</dd>
        </div>
        <div class="card">
          <dt>{{ sonPlan ? `${donemAdi(sonPlan.donem_kodu)} planı` : 'Dönem planı' }}</dt>
          <dd v-if="sonPlan">
            {{ sonPlan.toplam_akts }} AKTS
            <span
              class="badge"
              :class="sonPlan.durum === 'KESINLESTIRILDI' ? 'badge-success' : 'badge-warn'"
            >
              {{ sonPlan.durum === 'KESINLESTIRILDI' ? 'Kesinleşti' : 'Taslak' }}
            </span>
          </dd>
          <dd v-else class="bos">Henüz yok</dd>
        </div>
      </dl>
    </template>

    <div class="quick-grid">
      <RouterLink v-if="rolUygunMu(['OGRENCI'])" to="/akademik-gecmis" class="card quick-card">
        <h2>Akademik Geçmiş</h2>
        <p>Aldığınız dersleri, notlarınızı ve AKTS toplamınızı dönem dönem görün.</p>
        <span class="quick-link">Geçmişi aç →</span>
      </RouterLink>

      <RouterLink v-if="rolUygunMu(['OGRENCI'])" to="/donem-plani" class="card quick-card">
        <h2>Dönem Planı</h2>
        <p>Ders ekleyip çıkarın; ön koşul, AKTS ve saat çakışması uyarılarını anında görün.</p>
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

    <p class="durum-satiri" :class="{ hatali: error || health?.database === 'down' }">
      <span>API: {{ error ? 'ulaşılamıyor' : health ? 'çalışıyor' : 'kontrol ediliyor…' }}</span>
      <span v-if="health">
        Veri tabanı: {{ health.database === 'up' ? 'bağlı' : 'bağlı değil' }}
      </span>
      <span v-if="error">{{ error }}</span>
    </p>
  </section>
</template>

<style scoped>
.pano-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

h2 {
  margin: 0;
  font-size: 1.05rem;
}

.hedef-karti {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
}

.hedef-karti > div {
  flex: 1 1 260px;
}

.hedef-karti p {
  margin: 0.25rem 0 0;
  color: var(--text-secondary);
  overflow-wrap: anywhere;
}

.ozet-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 1rem;
  margin: 0;
}

dt {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-secondary);
}

dd {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.6rem;
  margin: 0.25rem 0 0;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.3;
}

dd.bos {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--text-secondary);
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
  max-width: 560px;
  text-decoration: none;
  transition: border-color 0.15s ease;
}

.quick-card:hover {
  border-color: var(--brand-accent);
}

.quick-card p {
  flex: 1;
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.quick-link {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--brand-accent);
}

.durum-satiri {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.25rem;
  margin: 0;
  font-size: 0.82rem;
  color: var(--text-secondary);
}

.durum-satiri.hatali {
  color: var(--danger-text);
}
</style>
