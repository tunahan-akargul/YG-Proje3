<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { apiGet, type AkademikGecmisYaniti } from '@/api/client'
import { BELIRSIZLIK, donemAdi, girdiMetni } from '@/lib/metin'
import type {
  DanismanOgrenciDetayi,
  DanismanOgrencileriYaniti,
  DanismanOzeti,
  IzlenenOgrenci,
  IzlenenOneri,
} from '@/api/danisman'

type Sekme = 'GECMIS' | 'PLAN' | 'ONERILER'

const sekmeler: { kod: Sekme; ad: string }[] = [
  { kod: 'GECMIS', ad: 'Akademik Geçmiş' },
  { kod: 'PLAN', ad: 'Aktif Plan ve Kural Sonuçları' },
  { kod: 'ONERILER', ad: 'AI Öneri Geçmişi' },
]

const oneriDurumlari: Record<IzlenenOneri['durum'], { ad: string; sinif: string }> = {
  BEKLIYOR: { ad: 'Karar bekliyor', sinif: 'badge-info' },
  KABUL: { ad: 'Kabul edildi', sinif: 'badge-success' },
  DUZENLENDI: { ad: 'Düzenlendi', sinif: 'badge-warn' },
  RET: { ad: 'Reddedildi', sinif: 'badge-danger' },
  BOS: { ad: 'Uygun öneri yok', sinif: 'badge-info' },
  HATA: { ad: 'Hata', sinif: 'badge-danger' },
}
const kuralDurumlari = {
  UYGUN: { ad: '✅ Uygun', sinif: 'badge-success' },
  UYARI: { ad: '⚠️ Uyarı', sinif: 'badge-warn' },
  ENGEL: { ad: '⛔ Kural ihlali', sinif: 'badge-danger' },
}

const danismanlar = ref<DanismanOzeti[]>([])
const seciliDanismanId = ref<number | null>(null)
const ogrenciler = ref<IzlenenOgrenci[]>([])
const seciliOgrenciId = ref<number | null>(null)
const detay = ref<DanismanOgrenciDetayi | null>(null)
const gecmis = ref<AkademikGecmisYaniti | null>(null)
const sekme = ref<Sekme>('GECMIS')
const listeYukleniyor = ref(true)
const detayYukleniyor = ref(false)
const listeHatasi = ref<string | null>(null)
const detayHatasi = ref<string | null>(null)

let listeIstegi = 0
let detayIstegi = 0

const hataMetni = (e: unknown, varsayilan: string) => (e instanceof Error ? e.message : varsayilan)
const gnoMetni = (gno: number | null) => (gno === null ? '—' : gno.toFixed(2))
const planMetni = (durum: 'TASLAK' | 'KESINLESTIRILDI') =>
  durum === 'KESINLESTIRILDI' ? 'KESİNLEŞTİRİLDİ' : 'TASLAK'
const tarihMetni = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })

function detayiKapat() {
  detayIstegi++
  seciliOgrenciId.value = null
  detay.value = null
  gecmis.value = null
  detayHatasi.value = null
  detayYukleniyor.value = false
}

async function ogrencileriYukle(danismanId: number) {
  detayiKapat()
  const istek = ++listeIstegi
  ogrenciler.value = []
  listeHatasi.value = null
  listeYukleniyor.value = true
  try {
    const yanit = await apiGet<DanismanOgrencileriYaniti>(`/danismanlar/${danismanId}/ogrenciler`)
    if (istek === listeIstegi) ogrenciler.value = yanit.ogrenciler
  } catch (e) {
    if (istek === listeIstegi) {
      listeHatasi.value = hataMetni(e, 'Öğrenci listesi yüklenemedi.')
    }
  } finally {
    if (istek === listeIstegi) listeYukleniyor.value = false
  }
}

async function ogrenciyiIncele(ogrenciId: number) {
  detayiKapat()
  const istek = detayIstegi
  seciliOgrenciId.value = ogrenciId
  sekme.value = 'GECMIS'
  detayYukleniyor.value = true
  try {
    const yeniDetay = await apiGet<DanismanOgrenciDetayi>(
      `/danismanlar/${seciliDanismanId.value}/ogrenciler/${ogrenciId}`,
    )
    const yeniGecmis = await apiGet<AkademikGecmisYaniti>(`/ogrenciler/${ogrenciId}/gecmis`)
    if (istek !== detayIstegi) return
    detay.value = yeniDetay
    gecmis.value = yeniGecmis
  } catch (e) {
    if (istek === detayIstegi) {
      detayHatasi.value = hataMetni(e, 'Öğrenci detayı yüklenemedi.')
    }
  } finally {
    if (istek === detayIstegi) detayYukleniyor.value = false
  }
}

watch(seciliDanismanId, (id) => {
  if (id !== null) void ogrencileriYukle(id)
})

onMounted(async () => {
  try {
    danismanlar.value = await apiGet<DanismanOzeti[]>('/danismanlar')
    if (danismanlar.value.length > 0) seciliDanismanId.value = danismanlar.value[0]!.id
    else listeYukleniyor.value = false
  } catch (e) {
    listeHatasi.value = hataMetni(e, 'Danışman listesi yüklenemedi.')
    listeYukleniyor.value = false
  }
})
</script>

<template>
  <section class="page-stack">
    <div class="page-header">
      <div>
        <h1 class="page-title">Danışman Görünümü</h1>
        <p class="page-subtitle">
          Atanmış öğrencilerin akademik geçmişi, dönem planı ve AI öneri geçmişi.
        </p>
        <span class="badge badge-info">Salt-Okunur Mod</span>
      </div>
      <div v-if="danismanlar.length > 1" class="form-field">
        <label for="danisman-sec">Danışman Seçin</label>
        <select id="danisman-sec" v-model.number="seciliDanismanId" class="form-control">
          <option v-for="d in danismanlar" :key="d.id" :value="d.id">{{ d.takma_ad }}</option>
        </select>
      </div>
    </div>

    <div v-if="listeHatasi" class="alert alert-danger" role="alert">{{ listeHatasi }}</div>

    <div v-else class="card">
      <h2>Atanmış Öğrenciler ({{ ogrenciler.length }})</h2>
      <p v-if="listeYukleniyor" class="muted">Öğrenciler yükleniyor…</p>
      <p v-else-if="ogrenciler.length === 0" class="muted">Atanmış öğrenci bulunmuyor.</p>
      <ul v-else class="ogrenci-listesi">
        <li
          v-for="o in ogrenciler"
          :key="o.id"
          class="ogrenci-satiri"
          :class="{ riskli: o.engel_sayisi, secili: o.id === seciliOgrenciId }"
        >
          <strong class="ogrenci-adi">{{ o.takma_ad }}</strong>
          <span>{{ o.sinif }}. Sınıf</span>
          <span>GNO: {{ gnoMetni(o.gno) }}</span>
          <span v-if="o.aktif_plan">
            {{ donemAdi(o.aktif_plan.donem_kodu) }} · {{ planMetni(o.aktif_plan.durum) }}
          </span>
          <span v-else class="muted">Plan yok</span>
          <span
            v-if="o.engel_sayisi !== null"
            class="badge"
            :class="o.engel_sayisi > 0 ? 'badge-danger' : 'badge-success'"
          >
            {{ o.engel_sayisi > 0 ? '⛔' : '✅' }} {{ o.engel_sayisi }} ENGEL
          </span>
          <span v-else class="muted">Denetim yok</span>
          <button
            type="button"
            class="btn btn-secondary"
            :aria-label="`${o.takma_ad} detayını incele`"
            @click="ogrenciyiIncele(o.id)"
          >
            İncele
          </button>
        </li>
      </ul>
    </div>

    <div v-if="detayHatasi" class="alert alert-danger" role="alert">{{ detayHatasi }}</div>
    <div v-else-if="detayYukleniyor" class="card">
      <p class="muted">Öğrenci detayı yükleniyor…</p>
    </div>

    <article v-else-if="detay && gecmis" class="card page-stack" data-test="ogrenci-detayi">
      <header>
        <h2>{{ detay.ogrenci.takma_ad }} · {{ detay.ogrenci.sinif }}. Sınıf</h2>
        <p class="muted">Hedef: {{ detay.ogrenci.hedef }}</p>
        <p v-if="detay.ogrenci.ilgi_alanlari.length > 0" class="muted">
          İlgi alanları: {{ detay.ogrenci.ilgi_alanlari.join(', ') }}
        </p>
      </header>

      <div class="sekmeler" role="group" aria-label="Öğrenci detay bölümleri">
        <button
          v-for="s in sekmeler"
          :key="s.kod"
          type="button"
          class="btn"
          :class="sekme === s.kod ? 'btn-primary' : 'btn-secondary'"
          :aria-pressed="sekme === s.kod"
          @click="sekme = s.kod"
        >
          {{ s.ad }}
        </button>
      </div>

      <section v-if="sekme === 'GECMIS'" class="page-stack">
        <p>
          GNO: <strong>{{ gnoMetni(gecmis.ozet.gno) }}</strong> · Tamamlanan:
          <strong>{{ gecmis.ozet.tamamlanan_akts }} AKTS</strong> · Dönem üst sınırı:
          <strong>{{ gecmis.ozet.max_akts }} AKTS</strong>
        </p>
        <p v-if="gecmis.donemler.length === 0" class="muted">Ders kaydı bulunmuyor.</p>
        <div v-for="donem in gecmis.donemler" :key="donem.donem_kodu">
          <h3>{{ donemAdi(donem.donem_kodu) }}</h3>
          <ul class="kayitlar">
            <li v-for="d in donem.dersler" :key="d.ders_kodu">
              <span>
                <strong>{{ d.ders_kodu }}</strong> — {{ d.ders_adi }} ({{ d.akts }} AKTS)
                <small v-if="!d.son_not_mu" class="muted">
                  Önceki deneme · Geçerli son not: {{ d.gecerli_not }}
                </small>
              </span>
              <span
                class="badge"
                :class="d.durum === 'GECTI' ? 'badge-success' : 'badge-danger'"
              >
                {{ d.durum === 'GECTI' ? 'GEÇTİ' : 'KALDI' }} ({{ d.harf_notu }})
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section v-else-if="sekme === 'PLAN'" class="page-stack">
        <p v-if="!detay.aktif_plan" class="muted">Kayıtlı dönem planı bulunmuyor.</p>
        <template v-else>
          <p>
            <strong>{{ donemAdi(detay.aktif_plan.donem_kodu) }}</strong> ·
            {{ planMetni(detay.aktif_plan.durum) }} · {{ detay.aktif_plan.kontrol.toplam_akts }} /
            {{ detay.aktif_plan.kontrol.max_akts }} AKTS · Güncelleme:
            {{ tarihMetni(detay.aktif_plan.guncelleme_zamani) }}
          </p>
          <ul class="kayitlar">
            <li v-for="d in detay.aktif_plan.dersler" :key="d.kod">
              <span>
                <strong>{{ d.kod }}</strong> — {{ d.ad }} ({{ d.akts }} AKTS)
              </span>
            </li>
          </ul>
          <h3>Kural sonuçları</h3>
          <p v-if="detay.aktif_plan.kontrol.ihlaller.length === 0" class="alert alert-success">
            ✅ Kural ihlali yok.
          </p>
          <div
            v-for="(ihlal, i) in detay.aktif_plan.kontrol.ihlaller"
            :key="i"
            class="alert"
            :class="ihlal.seviye === 'ENGEL' ? 'alert-danger' : 'alert-warn'"
          >
            {{ ihlal.seviye === 'ENGEL' ? '⛔ ENGEL' : '⚠️ UYARI' }} · {{ ihlal.kural }}:
            {{ ihlal.mesaj }}
          </div>
        </template>
      </section>

      <section v-else class="page-stack">
        <p class="alert alert-warn">
          AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez.
        </p>
        <p v-if="detay.oneriler.length === 0" class="muted">Kayıtlı AI önerisi bulunmuyor.</p>
        <div v-for="oneri in detay.oneriler" :key="oneri.id" class="oneri">
          <div class="oneri-baslik">
            <strong>{{ tarihMetni(oneri.olusturma_zamani) }} · {{ donemAdi(oneri.donem_kodu) }}</strong>
            <span class="badge" :class="oneriDurumlari[oneri.durum].sinif">
              {{ oneriDurumlari[oneri.durum].ad }}
              <template v-if="oneri.hata_kodu">({{ oneri.hata_kodu }})</template>
            </span>
          </div>
          <p class="muted">
            Model: {{ oneri.model_adi }} ({{ oneri.model_surumu }}) · Prompt:
            {{ oneri.prompt_surumu }}
            <template v-if="oneri.belirsizlik">
              · Belirsizlik: {{ BELIRSIZLIK[oneri.belirsizlik] }}
            </template>
            <template v-if="oneri.karar_zamani">
              · Karar: {{ tarihMetni(oneri.karar_zamani) }}
            </template>
          </p>
          <p v-if="oneri.genel_gerekce">{{ oneri.genel_gerekce }}</p>
          <p v-if="oneri.belirsizlik_nedeni" class="muted">{{ oneri.belirsizlik_nedeni }}</p>
          <p v-for="(uyari, i) in oneri.uyarilar" :key="i" class="muted">⚠️ {{ uyari }}</p>
          <ul class="kayitlar">
            <li v-for="d in oneri.detaylar" :key="d.id">
              <div>
                <strong>{{ d.onerilen_kod }}</strong>
                <template v-if="d.ders_adi"> — {{ d.ders_adi }} ({{ d.akts }} AKTS)</template>
                <p class="muted">{{ d.gerekce }}</p>
                <p class="muted">Kullanılan bilgiler: {{ d.kullanilan_girdiler.map(girdiMetni).join(', ') }}</p>
                <p v-for="(ihlal, i) in d.kural_ihlalleri" :key="i" class="muted">
                  {{ ihlal.kural }}: {{ ihlal.mesaj }}
                </p>
              </div>
              <div class="oge-rozetleri">
                <span class="badge" :class="kuralDurumlari[d.kural_durumu].sinif">
                  {{ kuralDurumlari[d.kural_durumu].ad }}
                </span>
                <span
                  v-if="d.kullanici_karari"
                  class="badge"
                  :class="d.kullanici_karari === 'KABUL' ? 'badge-success' : 'badge-danger'"
                >
                  Öğrenci: {{ d.kullanici_karari === 'KABUL' ? 'Kabul' : 'Ret' }}
                </span>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </article>
  </section>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

h2 {
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}

h3 {
  margin: 0 0 0.35rem;
  font-size: 0.95rem;
}

p {
  margin: 0;
}

.muted {
  color: var(--text-secondary);
  font-size: 0.88rem;
}

small.muted {
  display: block;
}

.page-header .badge {
  margin-top: 0.5rem;
}

.ogrenci-listesi,
.kayitlar {
  list-style: none;
  margin: 0;
  padding: 0;
}

.ogrenci-satiri {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  padding: 0.75rem;
  border-left: 4px solid transparent;
  border-bottom: 1px solid var(--border-subtle);
}

.ogrenci-satiri.riskli {
  border-left-color: var(--danger-border);
  background: #fef2f2;
}

.ogrenci-satiri.secili {
  border-left-color: var(--brand-accent);
  background: #eff6ff;
}

.ogrenci-satiri .btn {
  width: 100%;
}

.sekmeler {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 599px) {
  .sekmeler .btn {
    width: 100%;
  }
}

.kayitlar li {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 0.9rem;
}

.kayitlar .badge {
  flex-shrink: 0;
}

.oneri {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: 0.9rem;
}

.oneri-baslik,
.oge-rozetleri {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.4rem;
}

@media (min-width: 768px) {
  .ogrenci-satiri {
    display: grid;
    grid-template-columns: 1.4fr 0.8fr 0.9fr 1.9fr 1fr auto;
  }

  .ogrenci-satiri .btn {
    width: auto;
  }

  .ogrenci-satiri .badge {
    justify-self: start;
  }
}
</style>
