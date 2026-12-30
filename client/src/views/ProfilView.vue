<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ApiError, apiGet, apiSend, type OgrenciOzeti } from '@/api/client'

// Sınırlar sunucudaki profilSemasi ile aynıdır (routes/ogrenciler.ts).
const TAKMA_AD_EN_AZ = 2
const TAKMA_AD_EN_COK = 50
const HEDEF_EN_AZ = 10
const HEDEF_EN_COK = 500
const ILGI_EN_COK = 10
const ILGI_UZUNLUK = 30

const ogrenciler = ref<OgrenciOzeti[]>([])
const seciliId = ref<number | null>(null)
const takmaAd = ref('')
const sinif = ref(1)
const hedef = ref('')
const ilgiAlanlari = ref<string[]>([])
const yeniIlgi = ref('')

const yukleniyor = ref(true)
const kaydediliyor = ref(false)
const denendi = ref(false)
const hata = ref<string | null>(null)
const ilgiHatasi = ref<string | null>(null)
const kaydedildi = ref(false)

const hedefUzunlugu = computed(() => hedef.value.trim().length)
const takmaAdHatasi = computed(() => {
  const n = takmaAd.value.trim().length
  return n < TAKMA_AD_EN_AZ || n > TAKMA_AD_EN_COK
    ? `Takma ad ${TAKMA_AD_EN_AZ}–${TAKMA_AD_EN_COK} karakter olmalıdır.`
    : null
})
const hedefHatasi = computed(() =>
  hedefUzunlugu.value < HEDEF_EN_AZ || hedefUzunlugu.value > HEDEF_EN_COK
    ? `Hedef ${HEDEF_EN_AZ}–${HEDEF_EN_COK} karakter olmalıdır.`
    : null,
)

function formaYaz(o: OgrenciOzeti) {
  takmaAd.value = o.takma_ad
  sinif.value = o.sinif
  hedef.value = o.hedef
  ilgiAlanlari.value = [...o.ilgi_alanlari]
  yeniIlgi.value = ''
  ilgiHatasi.value = null
  hata.value = null
  denendi.value = false
}

function ogrenciSec() {
  kaydedildi.value = false
  const o = ogrenciler.value.find((x) => x.id === seciliId.value)
  if (o) formaYaz(o)
}

/** Kutudaki metni listeye ekler. Kutu boşsa da true döner; yalnızca kural dışı metinde false. */
function ilgiEkle(): boolean {
  ilgiHatasi.value = null
  const deger = yeniIlgi.value.trim()
  if (!deger) return true
  const ayni = (a: string) => a.toLocaleLowerCase('tr') === deger.toLocaleLowerCase('tr')
  if (deger.length > ILGI_UZUNLUK) {
    ilgiHatasi.value = `İlgi alanı en fazla ${ILGI_UZUNLUK} karakter olabilir.`
    return false
  }
  if (!ilgiAlanlari.value.some(ayni)) {
    if (ilgiAlanlari.value.length >= ILGI_EN_COK) {
      ilgiHatasi.value = `En fazla ${ILGI_EN_COK} ilgi alanı ekleyebilirsiniz.`
      return false
    }
    ilgiAlanlari.value.push(deger)
  }
  yeniIlgi.value = ''
  return true
}

function ilgiCikar(sira: number) {
  ilgiAlanlari.value.splice(sira, 1)
  ilgiHatasi.value = null
}

async function kaydet() {
  denendi.value = true
  kaydedildi.value = false
  hata.value = null
  const ilgiTamam = ilgiEkle() // yazılıp "Ekle"ye basılmamış ilgi alanı kaybolmasın
  if (seciliId.value === null || takmaAdHatasi.value || hedefHatasi.value || !ilgiTamam) return

  kaydediliyor.value = true
  try {
    const guncel = await apiSend<OgrenciOzeti>(`/ogrenciler/${seciliId.value}`, 'PUT', {
      takma_ad: takmaAd.value.trim(),
      sinif: sinif.value,
      hedef: hedef.value.trim(),
      ilgi_alanlari: ilgiAlanlari.value,
    })
    ogrenciler.value = ogrenciler.value.map((o) => (o.id === guncel.id ? guncel : o))
    formaYaz(guncel)
    kaydedildi.value = true
  } catch (err) {
    hata.value =
      err instanceof ApiError
        ? err.message
        : 'Profil kaydedilemedi. Sunucuya ulaşılamıyor olabilir, lütfen tekrar deneyin.'
  } finally {
    kaydediliyor.value = false
  }
}

onMounted(async () => {
  try {
    const liste = await apiGet<OgrenciOzeti[]>('/ogrenciler')
    ogrenciler.value = Array.isArray(liste) ? liste : []
    const ilk = ogrenciler.value[0]
    if (ilk) {
      seciliId.value = ilk.id
      formaYaz(ilk)
    }
  } catch (err) {
    hata.value = err instanceof Error ? err.message : 'Profil yüklenemedi.'
  } finally {
    yukleniyor.value = false
  }
})
</script>

<template>
  <section class="profil-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Profil</h1>
        <p class="page-subtitle">
          Hedefiniz ve ilgi alanlarınız AI önerilerinin gerekçesinde kullanılır.
        </p>
      </div>
      <div v-if="ogrenciler.length > 1" class="form-field">
        <label for="profil-ogrenci-sec">Öğrenci</label>
        <select
          id="profil-ogrenci-sec"
          v-model.number="seciliId"
          class="form-control"
          @change="ogrenciSec"
        >
          <option v-for="o in ogrenciler" :key="o.id" :value="o.id">{{ o.takma_ad }}</option>
        </select>
      </div>
    </div>

    <div v-if="hata" class="alert alert-danger" role="alert">{{ hata }}</div>
    <div v-if="kaydedildi" class="alert alert-success" role="status">Profiliniz kaydedildi.</div>

    <p v-if="yukleniyor" class="ipucu">Profil yükleniyor…</p>
    <p v-else-if="seciliId === null && !hata" class="ipucu">Düzenlenecek öğrenci profili yok.</p>

    <form
      v-else-if="seciliId !== null"
      class="card profil-form"
      novalidate
      @submit.prevent="kaydet"
      @input="kaydedildi = false"
    >
      <div class="ikili">
        <div class="form-field">
          <label for="profil-takma-ad">Takma ad</label>
          <input
            id="profil-takma-ad"
            v-model="takmaAd"
            class="form-control"
            autocomplete="off"
            aria-describedby="profil-takma-ad-not"
            :aria-invalid="denendi && !!takmaAdHatasi"
          />
          <span
            id="profil-takma-ad-not"
            :class="denendi && takmaAdHatasi ? 'alan-hatasi' : 'ipucu'"
          >
            {{ (denendi && takmaAdHatasi) || 'Gerçek adınızı yazmayın.' }}
          </span>
        </div>

        <div class="form-field">
          <label for="profil-sinif">Sınıf</label>
          <select id="profil-sinif" v-model.number="sinif" class="form-control">
            <option v-for="s in 4" :key="s" :value="s">{{ s }}. sınıf</option>
          </select>
        </div>
      </div>

      <div class="form-field">
        <label for="profil-hedef">Akademik hedef</label>
        <textarea
          id="profil-hedef"
          v-model="hedef"
          class="form-control"
          rows="4"
          aria-describedby="profil-hedef-not"
          :aria-invalid="denendi && !!hedefHatasi"
        />
        <span id="profil-hedef-not" :class="denendi && hedefHatasi ? 'alan-hatasi' : 'ipucu'">
          {{ (denendi && hedefHatasi) || 'AI servisine gönderilir; kişisel bilgi yazmayın.' }}
          ({{ hedefUzunlugu }}/{{ HEDEF_EN_COK }})
        </span>
      </div>

      <div class="form-field">
        <label for="profil-ilgi">İlgi alanları</label>
        <ul v-if="ilgiAlanlari.length > 0" class="ilgi-listesi">
          <li v-for="(ilgi, i) in ilgiAlanlari" :key="ilgi">
            <span>{{ ilgi }}</span>
            <button type="button" :aria-label="`${ilgi} ilgi alanını çıkar`" @click="ilgiCikar(i)">
              ✕
            </button>
          </li>
        </ul>
        <div class="ilgi-ekle">
          <input
            id="profil-ilgi"
            v-model="yeniIlgi"
            class="form-control"
            autocomplete="off"
            placeholder="ör. veri bilimi"
            aria-describedby="profil-ilgi-not"
            :aria-invalid="!!ilgiHatasi"
            @keydown.enter.prevent="ilgiEkle"
          />
          <button type="button" class="btn btn-secondary" @click="ilgiEkle">Ekle</button>
        </div>
        <span id="profil-ilgi-not" :class="ilgiHatasi ? 'alan-hatasi' : 'ipucu'">
          {{ ilgiHatasi ?? `En fazla ${ILGI_EN_COK} ilgi alanı.` }}
        </span>
      </div>

      <p class="ipucu">GNO ve tamamlanan AKTS ders kayıtlarınızdan hesaplanır, buradan değişmez.</p>

      <button type="submit" class="btn btn-primary" :disabled="kaydediliyor">
        {{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.profil-page {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  max-width: 720px;
}

.profil-form {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.profil-form > .btn {
  align-self: flex-start;
  min-width: 160px;
}

.ikili {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.form-control {
  width: 100%;
}

textarea.form-control {
  font: inherit;
  resize: vertical;
}

textarea:focus-visible {
  outline: 2px solid var(--brand-accent);
  outline-offset: 2px;
}

.ipucu,
.alan-hatasi {
  margin: 0;
  font-size: 0.82rem;
  color: var(--text-secondary);
}

.alan-hatasi {
  color: var(--danger-text);
  font-weight: 600;
}

.ilgi-listesi {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ilgi-listesi li {
  display: flex;
  align-items: center;
  max-width: 100%;
  padding-left: 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-muted);
  font-size: 0.88rem;
}

.ilgi-listesi span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.ilgi-listesi button {
  min-width: 44px;
  min-height: 44px;
  border: 0;
  background: none;
  color: var(--text-secondary);
  cursor: pointer;
}

.ilgi-ekle {
  display: flex;
  gap: 0.5rem;
}
</style>
