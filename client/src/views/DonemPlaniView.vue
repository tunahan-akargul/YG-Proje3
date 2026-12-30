<script setup lang="ts">
import { varsayilanDonemKodu } from '@/lib/donem'
import { computed, onMounted, ref, watch } from 'vue'
import {
  apiGet,
  apiSend,
  type DonemOzeti,
  type DonemPlaniDto,
  type KatalogDersiDto,
  type KontrolSonucu,
  type OgrenciOzeti,
} from '@/api/client'
import { donemAdi, saatMetni } from '@/lib/metin'
import { cevrimdisi } from '@/stores/baglanti'
import { sonPlaniSakla } from '@/stores/sonPlan'

interface PlanGetYaniti {
  plan: DonemPlaniDto | null
  kontrol: KontrolSonucu
}

const ogrenciler = ref<OgrenciOzeti[]>([])
const donemler = ref<DonemOzeti[]>([])
const planPaneli = ref<HTMLElement | null>(null)
const katalog = ref<KatalogDersiDto[]>([])

const seciliOgrenciId = ref<number | null>(null)
const seciliDonemKodu = ref<string>('')

const seciliDersKodlari = ref<string[]>([])
const kayitliPlan = ref<DonemPlaniDto | null>(null)
const kontrol = ref<KontrolSonucu | null>(null)

const aramaMetni = ref('')
const yalnizcaAcilanlar = ref(true)

const yukleniyor = ref(false)
const kaydediliyor = ref(false)
const hata = ref<string | null>(null)
const basariMesaji = ref<string | null>(null)

const katalogHaritasi = computed(() => new Map(katalog.value.map((d) => [d.kod, d])))

const seciliDonemTipi = computed(() => {
  const donem = donemler.value.find((d) => d.kod === seciliDonemKodu.value)
  return donem?.tip ?? null
})

const filtrelenmisKatalog = computed(() => {
  const q = aramaMetni.value.trim().toLocaleLowerCase('tr-TR')
  return katalog.value.filter((d) => {
    if (
      yalnizcaAcilanlar.value &&
      seciliDonemTipi.value &&
      d.acilma_donemi !== 'HER_IKISI' &&
      d.acilma_donemi !== seciliDonemTipi.value
    ) {
      return false
    }
    if (!q) return true
    return (
      d.kod.toLocaleLowerCase('tr-TR').includes(q) || d.ad.toLocaleLowerCase('tr-TR').includes(q)
    )
  })
})

const seciliDersDetaylari = computed(() =>
  seciliDersKodlari.value
    .map((kod) => katalogHaritasi.value.get(kod))
    .filter((d): d is KatalogDersiDto => d !== undefined),
)

const toplamAkts = computed(
  () => kontrol.value?.toplam_akts ?? seciliDersDetaylari.value.reduce((t, d) => t + d.akts, 0),
)
const maxAkts = computed(() => kontrol.value?.max_akts ?? 30)
const aktsYuzde = computed(() => Math.min(100, Math.round((toplamAkts.value / maxAkts.value) * 100)))

const engelIhlalleri = computed(
  () => kontrol.value?.ihlaller.filter((i) => i.seviye === 'ENGEL') ?? [],
)
const uyariIhlalleri = computed(
  () => kontrol.value?.ihlaller.filter((i) => i.seviye === 'UYARI') ?? [],
)

const degisiklikVar = computed(() => {
  const kayitli = [...(kayitliPlan.value?.ders_kodlari ?? [])].sort().join(',')
  const mevcut = [...seciliDersKodlari.value].sort().join(',')
  return kayitli !== mevcut
})

function cevrimdisiKopyala(plan: DonemPlaniDto) {
  sonPlaniSakla({
    takma_ad: ogrenciler.value.find((o) => o.id === plan.ogrenci_id)?.takma_ad ?? '',
    donem_kodu: plan.donem_kodu,
    durum: plan.durum,
    toplam_akts: plan.kontrol.toplam_akts,
    max_akts: plan.kontrol.max_akts,
    dersler: plan.ders_kodlari.map((kod) => {
      const ders = katalogHaritasi.value.get(kod)
      return {
        kod,
        ad: ders?.ad ?? '',
        akts: ders?.akts ?? 0,
        saatler: (ders?.ders_saatleri ?? []).map(saatMetni),
      }
    }),
    ihlaller: plan.kontrol.ihlaller.map(({ seviye, mesaj }) => ({ seviye, mesaj })),
    saklama_zamani: new Date().toISOString(),
  })
}

async function planYukle() {
  if (seciliOgrenciId.value === null || !seciliDonemKodu.value) return
  yukleniyor.value = true
  hata.value = null
  basariMesaji.value = null
  try {
    const q = new URLSearchParams({
      ogrenci_id: String(seciliOgrenciId.value),
      donem_kodu: seciliDonemKodu.value,
    })
    const yanit = await apiGet<PlanGetYaniti>(`/planlar?${q.toString()}`)
    kayitliPlan.value = yanit.plan
    seciliDersKodlari.value = yanit.plan ? [...yanit.plan.ders_kodlari] : []
    kontrol.value = yanit.kontrol
    if (yanit.plan) cevrimdisiKopyala(yanit.plan)
  } catch (e) {
    hata.value = e instanceof Error ? e.message : 'Dönem planı yüklenemedi.'
  } finally {
    yukleniyor.value = false
  }
}

async function planDogrula() {
  if (seciliOgrenciId.value === null || !seciliDonemKodu.value) return
  hata.value = null
  try {
    kontrol.value = await apiSend<KontrolSonucu>('/planlar/dogrula', 'POST', {
      ogrenci_id: seciliOgrenciId.value,
      donem_kodu: seciliDonemKodu.value,
      ders_kodlari: seciliDersKodlari.value,
    })
  } catch (e) {
    hata.value = e instanceof Error ? e.message : 'Kural doğrulaması yapılamadı.'
  }
}

function dersEkle(kod: string) {
  if (seciliDersKodlari.value.includes(kod)) return
  seciliDersKodlari.value = [...seciliDersKodlari.value, kod]
  basariMesaji.value = null
  void planDogrula()
}

function dersCikar(kod: string) {
  seciliDersKodlari.value = seciliDersKodlari.value.filter((k) => k !== kod)
  basariMesaji.value = null
  void planDogrula()
}

async function planKaydet(durum: 'TASLAK' | 'KESINLESTIRILDI') {
  if (seciliOgrenciId.value === null || !seciliDonemKodu.value) return
  kaydediliyor.value = true
  hata.value = null
  basariMesaji.value = null
  try {
    const kaydedilen = await apiSend<DonemPlaniDto>('/planlar', 'PUT', {
      ogrenci_id: seciliOgrenciId.value,
      donem_kodu: seciliDonemKodu.value,
      ders_kodlari: seciliDersKodlari.value,
      durum,
    })
    kayitliPlan.value = kaydedilen
    seciliDersKodlari.value = [...kaydedilen.ders_kodlari]
    kontrol.value = kaydedilen.kontrol
    cevrimdisiKopyala(kaydedilen)
    basariMesaji.value =
      durum === 'KESINLESTIRILDI'
        ? 'Dönem planı kesinleştirilerek kaydedildi.'
        : 'Dönem planı taslak olarak kaydedildi.'
  } catch (e) {
    hata.value = e instanceof Error ? e.message : 'Plan kaydedilemedi.'
  } finally {
    kaydediliyor.value = false
  }
}

watch([seciliOgrenciId, seciliDonemKodu], () => {
  void planYukle()
})

onMounted(async () => {
  yukleniyor.value = true
  hata.value = null
  try {
    const [ogrList, donemList, katalogList] = await Promise.all([
      apiGet<OgrenciOzeti[]>('/ogrenciler'),
      apiGet<DonemOzeti[]>('/donemler'),
      apiGet<KatalogDersiDto[]>('/planlar/katalog'),
    ])
    ogrenciler.value = Array.isArray(ogrList) ? ogrList : []
    donemler.value = Array.isArray(donemList) ? donemList : []
    katalog.value = Array.isArray(katalogList) ? katalogList : []

    if (ogrenciler.value.length > 0) {
      seciliOgrenciId.value = ogrenciler.value[0]!.id
    }
    if (donemler.value.length > 0) {
      seciliDonemKodu.value = varsayilanDonemKodu(donemler.value)
    } else {
      yukleniyor.value = false
    }
  } catch (e) {
    hata.value = e instanceof Error ? e.message : 'Planlama verileri yüklenemedi.'
    yukleniyor.value = false
  }
})
</script>

<template>
  <section class="plan-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Dönem Planı</h1>
        <p class="page-subtitle">
          Ders seçin, kural uyarılarını anında görün ve planınızı kaydedin. AI servisi gerekmez.
        </p>
      </div>

      <div class="selectors">
        <div v-if="ogrenciler.length > 1" class="form-field">
          <label for="plan-ogrenci-sec">Öğrenci</label>
          <select id="plan-ogrenci-sec" v-model.number="seciliOgrenciId" class="form-control">
            <option v-for="o in ogrenciler" :key="o.id" :value="o.id">
              {{ o.takma_ad }} ({{ o.sinif }}. Sınıf)
            </option>
          </select>
        </div>

        <div v-if="donemler.length > 0" class="form-field">
          <label for="plan-donem-sec">Dönem</label>
          <select id="plan-donem-sec" v-model="seciliDonemKodu" class="form-control">
            <option v-for="d in donemler" :key="d.id" :value="d.kod">
              {{ donemAdi(d.kod) }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <div v-if="hata" class="alert alert-danger" role="alert">{{ hata }}</div>
    <div v-if="basariMesaji" class="alert alert-info" role="status">{{ basariMesaji }}</div>

    <div class="plan-grid">
      <!-- Sol sütun: Ders Kataloğu -->
      <section class="card catalog-panel" aria-labelledby="katalog-baslik">
        <div class="panel-header">
          <h2 id="katalog-baslik">Ders Kataloğu</h2>
          <span class="badge badge-info">{{ filtrelenmisKatalog.length }} ders</span>
        </div>

        <div class="catalog-filters">
          <div class="form-field">
            <label for="ders-ara">Ders Ara</label>
            <input
              id="ders-ara"
              v-model="aramaMetni"
              type="search"
              class="form-control"
              placeholder="Kod veya ders adı (ör. BIL102)…"
            />
          </div>
          <label class="checkbox-row">
            <input v-model="yalnizcaAcilanlar" type="checkbox" />
            <span>Yalnızca bu dönemde açılan dersleri göster</span>
          </label>
        </div>

        <div v-if="filtrelenmisKatalog.length === 0" class="muted">
          Filtreye uygun ders bulunamadı.
        </div>

        <ul v-else class="catalog-list">
          <li v-for="ders in filtrelenmisKatalog" :key="ders.kod" class="catalog-item">
            <div class="catalog-info">
              <div class="catalog-title">
                <strong>{{ ders.kod }}</strong> · {{ ders.ad }}
              </div>
              <div class="catalog-meta">
                <span>{{ ders.akts }} AKTS</span>
                <span>{{ ders.tur === 'ZORUNLU' ? 'Zorunlu' : 'Seçmeli' }}</span>
                <span>{{ ders.sinif }}. Sınıf</span>
              </div>
              <div v-if="ders.onkosullar.length > 0" class="catalog-sub">
                Ön koşul: {{ ders.onkosullar.join(', ') }}
              </div>
              <div v-if="ders.ders_saatleri.length > 0" class="catalog-sub">
                Saat: {{ ders.ders_saatleri.map(saatMetni).join(', ') }}
              </div>
            </div>

            <button
              v-if="!seciliDersKodlari.includes(ders.kod)"
              type="button"
              class="btn btn-primary"
              @click="dersEkle(ders.kod)"
            >
              + Ekle
            </button>
            <button
              v-else
              type="button"
              class="btn btn-secondary"
              @click="dersCikar(ders.kod)"
            >
              Çıkar
            </button>
          </li>
        </ul>
      </section>

      <!-- Sağ sütun: Seçilen Plan ve Kural Uyarıları -->
      <section ref="planPaneli" class="card selected-panel" aria-labelledby="planim-baslik">
        <div class="panel-header">
          <h2 id="planim-baslik">Seçilen Plan</h2>
          <div class="status-badges">
            <span
              v-if="kayitliPlan"
              class="badge"
              :class="kayitliPlan.durum === 'KESINLESTIRILDI' ? 'badge-success' : 'badge-warn'"
            >
              {{ kayitliPlan.durum === 'KESINLESTIRILDI' ? 'KESİNLEŞTİRİLDİ' : 'TASLAK' }}
            </span>
            <span v-else class="badge badge-info">Yeni Plan</span>
            <span v-if="degisiklikVar" class="badge badge-warn">Kaydedilmedi</span>
          </div>
        </div>

        <div class="akts-box">
          <div class="akts-row">
            <span>Toplam AKTS</span>
            <strong :class="{ 'text-danger': toplamAkts > maxAkts }">
              {{ toplamAkts }} / {{ maxAkts }} AKTS
            </strong>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div
              class="progress-fill"
              :class="{ 'progress-over': toplamAkts > maxAkts }"
              :style="{ width: `${aktsYuzde}%` }"
            />
          </div>
        </div>

        <div v-if="yukleniyor" class="muted">Plan yükleniyor…</div>
        <div v-else-if="seciliDersDetaylari.length === 0" class="muted">
          Henüz ders seçilmedi. Katalogdan ders ekleyebilirsiniz.
        </div>

        <ul v-else class="selected-list">
          <li v-for="ders in seciliDersDetaylari" :key="ders.kod" class="selected-item">
            <div>
              <strong>{{ ders.kod }}</strong> · {{ ders.ad }}
              <span class="akts-tag">({{ ders.akts }} AKTS)</span>
            </div>
            <button
              type="button"
              class="btn btn-danger btn-compact"
              :aria-label="`${ders.kod} dersini plandan çıkar`"
              @click="dersCikar(ders.kod)"
            >
              Çıkar
            </button>
          </li>
        </ul>

        <!-- Kural Motoru Çıktısı -->
        <div class="rules-section" aria-live="polite">
          <h3>Kural Denetimi</h3>

          <div
            v-if="kontrol && kontrol.ihlaller.length === 0 && seciliDersKodlari.length > 0"
            class="alert alert-success"
          >
            Tüm kurallar sağlandı; plan kesinleştirilebilir.
          </div>

          <ul v-if="engelIhlalleri.length > 0" class="violation-list">
            <li
              v-for="(ihlal, idx) in engelIhlalleri"
              :key="`e-${idx}`"
              class="violation-item violation-engel"
            >
              <div class="violation-head">
                <span class="badge badge-danger">ENGEL · {{ ihlal.kural }}</span>
                <strong v-if="ihlal.ders">{{ ihlal.ders }}</strong>
              </div>
              <p>{{ ihlal.mesaj }}</p>
            </li>
          </ul>

          <ul v-if="uyariIhlalleri.length > 0" class="violation-list">
            <li
              v-for="(ihlal, idx) in uyariIhlalleri"
              :key="`u-${idx}`"
              class="violation-item violation-uyari"
            >
              <div class="violation-head">
                <span class="badge badge-warn">UYARI · {{ ihlal.kural }}</span>
                <strong v-if="ihlal.ders">{{ ihlal.ders }}</strong>
              </div>
              <p>{{ ihlal.mesaj }}</p>
            </li>
          </ul>
        </div>

        <div class="action-bar">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="cevrimdisi || kaydediliyor || seciliOgrenciId === null"
            @click="planKaydet('TASLAK')"
          >
            {{ kaydediliyor ? 'Kaydediliyor…' : 'Taslak Kaydet' }}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="
              cevrimdisi ||
              kaydediliyor ||
              seciliDersKodlari.length === 0 ||
              !kontrol ||
              !kontrol.kesinlestirilebilir
            "
            @click="planKaydet('KESINLESTIRILDI')"
          >
            Planı Kesinleştir
          </button>
        </div>
        <p class="helper-note">
          ENGEL seviyesinde ihlal varken plan taslak olarak kaydedilebilir ancak kesinleştirilemez.
        </p>
      </section>
    </div>

    <!-- Telefonda plan paneli uzun kataloğun altında kalır; özet hep görünür. -->
    <div class="plan-ozeti">
      <span>
        <strong>{{ toplamAkts }} / {{ maxAkts }} AKTS</strong> · {{ seciliDersKodlari.length }} ders
        <span v-if="engelIhlalleri.length > 0" class="text-danger">
          · {{ engelIhlalleri.length }} engel
        </span>
      </span>
      <button type="button" class="btn btn-primary" @click="planPaneli?.scrollIntoView()">
        Planı gör
      </button>
    </div>
  </section>
</template>

<style scoped>
.plan-page {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.plan-ozeti {
  position: sticky;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0 -1rem -1rem;
  padding: 0.6rem 1rem;
  border-top: 1px solid var(--border-color);
  background: var(--bg-surface);
  font-size: 0.9rem;
}

.selected-panel {
  scroll-margin-top: 80px;
}

.plan-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.1rem;
  align-items: start;
}

@media (min-width: 960px) {
  .plan-grid {
    grid-template-columns: 1.15fr 1fr;
  }

  .plan-ozeti {
    display: none;
  }

  .selected-panel {
    position: sticky;
    top: 1rem;
    max-height: calc(100vh - 2rem);
    overflow-y: auto;
  }
}

.panel-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.9rem;
}

.panel-header h2 {
  margin: 0;
  font-size: 1.1rem;
}

.status-badges {
  display: flex;
  gap: 0.4rem;
}

.catalog-filters {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-bottom: 0.9rem;
}

.checkbox-row {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  font-size: 0.86rem;
  color: var(--text-secondary);
  cursor: pointer;
}

.catalog-list,
.selected-list,
.violation-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.catalog-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-page);
}

.catalog-item .btn,
.selected-item .btn {
  flex-shrink: 0;
}

.catalog-info {
  min-width: 0;
}

.catalog-title {
  font-size: 0.92rem;
}

.catalog-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  font-size: 0.8rem;
  color: var(--text-secondary);
  margin-top: 0.2rem;
}

.catalog-sub {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 0.15rem;
}

.akts-box {
  margin-bottom: 0.9rem;
}

.akts-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.9rem;
  margin-bottom: 0.35rem;
}

.text-danger {
  color: var(--danger-text);
}

.progress-track {
  height: 10px;
  border-radius: 999px;
  background: var(--bg-muted);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--brand-accent);
  transition: width 0.2s ease;
}

.progress-over {
  background: #dc2626;
}

.selected-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
}

.akts-tag {
  color: var(--text-muted);
  font-size: 0.82rem;
}

.btn-compact {
  padding: 0.35rem 0.75rem;
}

.rules-section {
  margin-top: 1.1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.rules-section h3 {
  margin: 0;
  font-size: 0.96rem;
}

.violation-item {
  padding: 0.7rem 0.8rem;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  font-size: 0.86rem;
}

.violation-item p {
  margin: 0.35rem 0 0;
}

.violation-engel {
  background: #fef2f2;
  border-color: var(--danger-border);
  color: var(--danger-text);
}

.violation-uyari {
  background: #fffbeb;
  border-color: var(--warn-border);
  color: var(--warn-text);
}

.violation-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 1.1rem;
}

.action-bar .btn {
  flex: 1;
}

.helper-note {
  margin: 0.6rem 0 0;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.muted {
  color: var(--text-secondary);
  font-size: 0.9rem;
}
</style>
