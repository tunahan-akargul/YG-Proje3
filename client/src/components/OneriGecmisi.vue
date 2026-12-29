<script setup lang="ts">
import type { AiOneriDto, OneriDurumuDto } from '@/api/client'

defineProps<{ oneriler: AiOneriDto[]; hata: boolean }>()
defineEmits<{ ac: [oneri: AiOneriDto] }>()

const DURUMLAR: Record<OneriDurumuDto, { metin: string; sinif: string }> = {
  BEKLIYOR: { metin: 'Karar bekliyor', sinif: 'badge-info' },
  KABUL: { metin: 'Kabul edildi', sinif: 'badge-success' },
  DUZENLENDI: { metin: 'Düzenlenerek kabul edildi', sinif: 'badge-success' },
  RET: { metin: 'Reddedildi', sinif: 'badge-danger' },
  BOS: { metin: 'Uygun öneri yok', sinif: 'badge-warn' },
  HATA: { metin: 'Alınamadı', sinif: 'badge-warn' },
}

const tarih = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

function dersMetni(oneri: AiOneriDto): string {
  const kararVar = oneri.durum === 'KABUL' || oneri.durum === 'DUZENLENDI'
  const kodlar = oneri.detaylar
    .filter((d) => !kararVar || d.kullanici_karari === 'KABUL')
    .map((d) => d.onerilen_kod)
  if (kodlar.length === 0) return ''
  return `${kararVar ? 'Kabul edilen' : 'Önerilen'}: ${kodlar.join(', ')}`
}
</script>

<template>
  <section class="card" aria-labelledby="gecmis-baslik">
    <h2 id="gecmis-baslik">Öneri Geçmişi</h2>
    <p v-if="hata" class="bilgi" role="alert">Öneri geçmişi yüklenemedi.</p>
    <p v-else-if="oneriler.length === 0" class="bilgi">Henüz AI önerisi almadınız.</p>
    <ul v-else class="liste">
      <li v-for="o in oneriler" :key="o.id ?? o.olusturma_zamani">
        <div class="metin">
          <div class="ust">
            <strong>{{ o.donem_kodu }}</strong>
            <span class="badge" :class="DURUMLAR[o.durum].sinif">{{ DURUMLAR[o.durum].metin }}</span>
          </div>
          <div class="bilgi">{{ tarih(o.olusturma_zamani) }}</div>
          <div v-if="dersMetni(o)" class="dersler">{{ dersMetni(o) }}</div>
        </div>
        <button
          v-if="o.detaylar.length > 0"
          type="button"
          class="btn btn-secondary"
          :aria-label="`${o.donem_kodu} önerisini aç (${tarih(o.olusturma_zamani)})`"
          @click="$emit('ac', o)"
        >
          Aç
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
h2 {
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}

.liste {
  margin: 0;
  padding: 0;
  list-style: none;
}

.liste li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 0;
  border-top: 1px solid var(--border-subtle);
}

.metin {
  min-width: 0;
}

.ust {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.bilgi {
  margin: 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.dersler {
  font-size: 0.9rem;
  color: var(--text-secondary);
}
</style>
