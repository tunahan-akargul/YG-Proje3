<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { apiGet, type AkademikGecmisYaniti, type OgrenciOzeti } from '@/api/client'
import { donemAdi } from '@/lib/metin'

type DurumFiltresi = 'TUMU' | 'GECTI' | 'KALDI'

const ogrenciler = ref<OgrenciOzeti[]>([])
const seciliOgrenciId = ref<number | null>(null)
const gecmis = ref<AkademikGecmisYaniti | null>(null)
const filtre = ref<DurumFiltresi>('TUMU')
const yukleniyor = ref(false)
const hata = ref<string | null>(null)

const filtrelenmisDonemler = computed(() => {
  if (!gecmis.value) return []
  return gecmis.value.donemler
    .map((donem) => ({
      ...donem,
      dersler: donem.dersler.filter((d) =>
        filtre.value === 'TUMU' ? true : d.durum === filtre.value,
      ),
    }))
    .filter((donem) => donem.dersler.length > 0)
})

async function gecmisYukle(ogrenciId: number) {
  yukleniyor.value = true
  hata.value = null
  try {
    gecmis.value = await apiGet<AkademikGecmisYaniti>(`/ogrenciler/${ogrenciId}/gecmis`)
  } catch (e) {
    hata.value = e instanceof Error ? e.message : 'Akademik geçmiş yüklenemedi.'
    gecmis.value = null
  } finally {
    yukleniyor.value = false
  }
}

watch(seciliOgrenciId, (yeniId) => {
  if (yeniId !== null) {
    void gecmisYukle(yeniId)
  }
})

onMounted(async () => {
  yukleniyor.value = true
  hata.value = null
  try {
    ogrenciler.value = await apiGet<OgrenciOzeti[]>('/ogrenciler')
    if (ogrenciler.value.length > 0) {
      seciliOgrenciId.value = ogrenciler.value[0]!.id
    } else {
      yukleniyor.value = false
    }
  } catch (e) {
    hata.value = e instanceof Error ? e.message : 'Öğrenci listesi yüklenemedi.'
    yukleniyor.value = false
  }
})
</script>

<template>
  <section class="gecmis-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Akademik Geçmiş</h1>
        <p class="page-subtitle">
          Tamamlanan, kalınan ve planlanan dersler ile toplam AKTS ve GNO özeti.
        </p>
      </div>

      <div v-if="ogrenciler.length > 1" class="form-field student-picker">
        <label for="gecmis-ogrenci-sec">Öğrenci Seçin</label>
        <select
          id="gecmis-ogrenci-sec"
          v-model.number="seciliOgrenciId"
          class="form-control"
        >
          <option v-for="o in ogrenciler" :key="o.id" :value="o.id">
            {{ o.takma_ad }} ({{ o.sinif }}. Sınıf)
          </option>
        </select>
      </div>
    </div>

    <div v-if="hata" class="alert alert-danger" role="alert">
      {{ hata }}
    </div>

    <div v-else-if="yukleniyor && !gecmis" class="card">
      <p class="muted">Akademik geçmiş yükleniyor…</p>
    </div>

    <template v-else-if="gecmis">
      <div class="kpi-grid">
        <article class="card kpi-card">
          <span class="kpi-label">GNO</span>
          <strong class="kpi-value">{{
            gecmis.ozet.gno !== null ? gecmis.ozet.gno.toFixed(2) : '—'
          }}</strong>
          <span class="kpi-sub">
            {{ gecmis.ozet.gecilen_ders_sayisi }} geçilen ·
            {{ gecmis.ozet.kalinan_ders_sayisi }} kalan ders
          </span>
        </article>

        <article class="card kpi-card">
          <span class="kpi-label">Tamamlanan AKTS</span>
          <strong class="kpi-value">{{ gecmis.ozet.tamamlanan_akts }}</strong>
          <span class="kpi-sub">Geçer notlu son kayıtlar toplamı</span>
        </article>

        <article class="card kpi-card">
          <span class="kpi-label">Dönem AKTS Üst Sınırı</span>
          <strong class="kpi-value">{{ gecmis.ozet.max_akts }} AKTS</strong>
          <span class="kpi-sub">GNO kuralına göre hesaplanır</span>
        </article>

        <article class="card kpi-card">
          <span class="kpi-label">Planlanan AKTS</span>
          <strong class="kpi-value">{{ gecmis.ozet.planlanan_akts }} AKTS</strong>
          <span class="kpi-sub">{{ gecmis.planlanan_donemler.length }} kayıtlı dönem planı</span>
        </article>
      </div>

      <div class="card filter-bar">
        <div class="filter-group" role="group" aria-label="Durum filtresi">
          <button
            type="button"
            class="btn"
            :class="filtre === 'TUMU' ? 'btn-primary' : 'btn-secondary'"
            @click="filtre = 'TUMU'"
          >
            Tümü
          </button>
          <button
            type="button"
            class="btn"
            :class="filtre === 'GECTI' ? 'btn-primary' : 'btn-secondary'"
            @click="filtre = 'GECTI'"
          >
            Geçilenler
          </button>
          <button
            type="button"
            class="btn"
            :class="filtre === 'KALDI' ? 'btn-primary' : 'btn-secondary'"
            @click="filtre = 'KALDI'"
          >
            Kalanlar
          </button>
        </div>
        <p class="filter-note">
          Bir ders birden fazla kez alındıysa <strong>son not</strong> geçerli kabul edilir.
        </p>
      </div>

      <div v-if="filtrelenmisDonemler.length === 0" class="card">
        <p class="muted">Seçili filtreye uygun geçmiş ders kaydı bulunmuyor.</p>
      </div>

      <article
        v-for="donem in filtrelenmisDonemler"
        :key="donem.donem_kodu"
        class="card term-card"
      >
        <header class="term-header">
          <h2>{{ donemAdi(donem.donem_kodu) }}</h2>
          <span class="badge badge-info">Toplam {{ donem.toplam_akts }} AKTS</span>
        </header>

        <div class="desktop-table">
          <table>
            <thead>
              <tr>
                <th class="col-kod">Kod</th>
                <th>Ders Adı</th>
                <th class="col-dar">AKTS</th>
                <th class="col-dar">Harf Notu</th>
                <th class="col-durum">Durum</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="ders in donem.dersler"
                :key="`${donem.donem_kodu}-${ders.ders_kodu}`"
                :class="{ 'row-superseded': !ders.son_not_mu }"
              >
                <td class="code-cell">{{ ders.ders_kodu }}</td>
                <td>
                  <div class="course-name">{{ ders.ders_adi }}</div>
                  <div v-if="!ders.son_not_mu" class="repeat-note">
                    Önceki deneme · Geçerli son not: {{ ders.gecerli_not }} ({{
                      ders.gecerli_durum === 'GECTI' ? 'GEÇTİ' : 'KALDI'
                    }})
                  </div>
                </td>
                <td>{{ ders.akts }}</td>
                <td class="grade-cell">{{ ders.harf_notu }}</td>
                <td>
                  <span
                    class="badge"
                    :class="ders.durum === 'GECTI' ? 'badge-success' : 'badge-danger'"
                  >
                    {{ ders.durum === 'GECTI' ? `GEÇTİ (${ders.harf_notu})` : 'KALDI' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="mobile-cards">
          <div
            v-for="ders in donem.dersler"
            :key="`m-${donem.donem_kodu}-${ders.ders_kodu}`"
            class="mobile-course-card"
            :class="{ 'row-superseded': !ders.son_not_mu }"
          >
            <div class="mobile-course-top">
              <strong>{{ ders.ders_kodu }} · {{ ders.ders_adi }}</strong>
              <span
                class="badge"
                :class="ders.durum === 'GECTI' ? 'badge-success' : 'badge-danger'"
              >
                {{ ders.durum === 'GECTI' ? `GEÇTİ (${ders.harf_notu})` : 'KALDI' }}
              </span>
            </div>
            <div class="mobile-course-meta">
              <span>{{ ders.akts }} AKTS</span>
              <span>Not: {{ ders.harf_notu }}</span>
            </div>
            <p v-if="!ders.son_not_mu" class="repeat-note">
              Önceki deneme · Geçerli son not: {{ ders.gecerli_not }}
            </p>
          </div>
        </div>
      </article>

      <section class="card planned-section" aria-labelledby="planlanan-baslik">
        <div class="term-header">
          <div>
            <h2 id="planlanan-baslik">Planlanan Dersler</h2>
            <p class="page-subtitle">
              Kayıtlı dönem planlarınız akademik geçmişten ayrı olarak listelenir.
            </p>
          </div>
          <RouterLink to="/donem-plani" class="btn btn-primary">Planı Düzenle</RouterLink>
        </div>

        <div v-if="gecmis.planlanan_donemler.length === 0" class="muted">
          Henüz kaydedilmiş bir dönem planı yok. Dönem Planı ekranından yeni plan oluşturabilirsiniz.
        </div>

        <div v-else class="planned-list">
          <div
            v-for="plan in gecmis.planlanan_donemler"
            :key="plan.plan_id"
            class="planned-item"
          >
            <div class="planned-item-header">
              <strong>{{ donemAdi(plan.donem_kodu) }}</strong>
              <div class="planned-badges">
                <span
                  class="badge"
                  :class="plan.durum === 'KESINLESTIRILDI' ? 'badge-success' : 'badge-warn'"
                >
                  {{ plan.durum === 'KESINLESTIRILDI' ? 'KESİNLEŞTİRİLDİ' : 'TASLAK' }}
                </span>
                <span class="badge badge-info">{{ plan.toplam_akts }} AKTS</span>
              </div>
            </div>

            <ul class="planned-courses">
              <li v-for="d in plan.dersler" :key="`${plan.plan_id}-${d.kod}`">
                <strong>{{ d.kod }}</strong> — {{ d.ad }} ({{ d.akts }} AKTS)
              </li>
            </ul>
          </div>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.gecmis-page {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.student-picker {
  min-width: 220px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.9rem;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.kpi-label {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-weight: 600;
}

.kpi-value {
  font-size: 1.65rem;
  line-height: 1.2;
  color: var(--text-primary);
}

.kpi-sub {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.filter-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.filter-note {
  margin: 0;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.term-card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.term-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.term-header h2 {
  margin: 0;
  font-size: 1.1rem;
}

.desktop-table {
  display: none;
}

/* Sabit sütunlar: her dönemin tablosu aynı hizada durur. */
table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}

th,
td {
  text-align: left;
  padding: 0.65rem 0.5rem;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 0.9rem;
}

th {
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--text-muted);
}

.col-kod {
  width: 6.5rem;
}

.col-dar {
  width: 6.5rem;
}

.col-durum {
  width: 8rem;
}

.code-cell,
.grade-cell {
  font-weight: 700;
  white-space: nowrap;
}

.row-superseded {
  opacity: 0.78;
  background: #f8fafc;
}

.repeat-note {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.mobile-cards {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.mobile-course-card {
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: 0.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.mobile-course-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.mobile-course-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.84rem;
  color: var(--text-secondary);
}

.planned-section {
  background: #eff6ff;
  border-color: #bfdbfe;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.planned-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.planned-item {
  background: #ffffff;
  border: 1px solid #bfdbfe;
  border-radius: var(--radius-sm);
  padding: 0.9rem;
}

.planned-item-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.planned-badges {
  display: flex;
  gap: 0.4rem;
}

.planned-courses {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.muted {
  margin: 0;
  color: var(--text-secondary);
}

@media (min-width: 768px) {
  .desktop-table {
    display: block;
  }

  .mobile-cards {
    display: none;
  }
}
</style>
