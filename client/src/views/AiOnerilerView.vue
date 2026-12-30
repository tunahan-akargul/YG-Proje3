<script setup lang="ts">
import { varsayilanDonemKodu } from '@/lib/donem'
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import OneriGecmisi from '@/components/OneriGecmisi.vue'
import {
  ApiError,
  apiGet,
  apiSend,
  type AiOneriDetayDto,
  type AiOneriDto,
  type DonemOzeti,
  type DonemPlaniDto,
  type OgrenciOzeti,
} from '@/api/client'
import { BELIRSIZLIK, donemAdi, girdiMetni, ONERI_DURUMU } from '@/lib/metin'
import { cevrimdisi } from '@/stores/baglanti'

const SABIT_TAVSIYE_ETIKETI =
  'AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez.'

const ogrenciler = ref<OgrenciOzeti[]>([])
const donemler = ref<DonemOzeti[]>([])
const seciliOgrenciId = ref<number | null>(null)
const seciliDonemKodu = ref<string>('')

const aktifOneri = ref<AiOneriDto | null>(null)
const seciliKodlar = ref<string[]>([])
const gecmis = ref<AiOneriDto[]>([])
const gecmisHatasi = ref(false)
const demoModu = ref(false)
const veriBilgisiAcik = ref(false)

const yukleniyor = ref(false)
const kararKaydediliyor = ref(false)
const hataMesaji = ref<string | null>(null)
const bilgiMesaji = ref<string | null>(null)

const eklenebilirOgeler = computed(() =>
  (aktifOneri.value?.detaylar ?? []).filter((d) => d.kural_durumu !== 'ENGEL'),
)

const tumunuKabulEdilebilir = computed(() => {
  if (!aktifOneri.value) return false
  if (aktifOneri.value.tumunu_kabul_edilebilir === false) return false
  return eklenebilirOgeler.value.length > 0
})

const kararVerildiMi = computed(() => {
  const durum = aktifOneri.value?.durum
  return durum === 'KABUL' || durum === 'RET' || durum === 'DUZENLENDI'
})

function secimleriHazirla(oneri: AiOneriDto) {
  seciliKodlar.value = oneri.detaylar
    .filter((d) => d.kural_durumu !== 'ENGEL')
    .map((d) => d.onerilen_kod)
}

function ogeSeciliMi(kod: string): boolean {
  return seciliKodlar.value.includes(kod)
}

function ogeSecimDegistir(oge: AiOneriDetayDto) {
  if (oge.kural_durumu === 'ENGEL') return
  if (seciliKodlar.value.includes(oge.onerilen_kod)) {
    seciliKodlar.value = seciliKodlar.value.filter((k) => k !== oge.onerilen_kod)
  } else {
    seciliKodlar.value = [...seciliKodlar.value, oge.onerilen_kod]
  }
}

function hataMesajiniCevir(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) {
      return 'AI kullanım sınırına ulaşıldı. Daha sonra tekrar deneyebilir veya manuel planlamaya devam edebilirsiniz.'
    }
    // Sunucu yoğunlukta ne yapılacağını söyleyen güvenli bir mesaj döner.
    if ((err.body as { hata_kodu?: string } | undefined)?.hata_kodu === 'YOGUN') return err.message
    if (err.status === 503 || err.status === 504) {
      return 'AI servisi şu anda yanıt vermiyor. Planınızı Dönem Planı ekranından manuel olarak oluşturabilirsiniz.'
    }
    if (err.status === 404) {
      return 'AI öneri servisi henüz etkin değil. Aşağıdan örnek öneriyle önizleme yapabilir veya manuel planlamaya devam edebilirsiniz.'
    }
    return err.message
  }
  return 'AI servisine ulaşılamadı. Planınızı Dönem Planı ekranından manuel olarak oluşturabilirsiniz.'
}

async function gecmisiYukle() {
  const ogrenciId = seciliOgrenciId.value
  if (ogrenciId === null) return
  try {
    const kayitlar = await apiGet<AiOneriDto[]>(`/ogrenciler/${ogrenciId}/oneriler`)
    // Yanıt gelene kadar başka öğrenci seçildiyse eski yanıt yok sayılır.
    if (seciliOgrenciId.value !== ogrenciId) return
    gecmis.value = kayitlar
    gecmisHatasi.value = false
  } catch {
    if (seciliOgrenciId.value === ogrenciId) gecmisHatasi.value = true
  }
}

function gecmistenAc(oneri: AiOneriDto) {
  hataMesaji.value = null
  bilgiMesaji.value = null
  demoModu.value = false
  // Kabul edilen dersler plana önerinin kendi döneminde eklenmelidir.
  seciliDonemKodu.value = oneri.donem_kodu
  aktifOneri.value = oneri
  seciliKodlar.value =
    oneri.durum === 'BEKLIYOR'
      ? oneri.detaylar.filter((d) => d.kural_durumu !== 'ENGEL').map((d) => d.onerilen_kod)
      : oneri.detaylar.filter((d) => d.kullanici_karari === 'KABUL').map((d) => d.onerilen_kod)
}

watch(seciliOgrenciId, () => {
  gecmis.value = []
  aktifOneri.value = null
  void gecmisiYukle()
})

async function yeniOneriAl() {
  if (seciliOgrenciId.value === null || !seciliDonemKodu.value) return
  yukleniyor.value = true
  hataMesaji.value = null
  bilgiMesaji.value = null
  demoModu.value = false

  try {
    const oneri = await apiSend<AiOneriDto>('/oneriler', 'POST', {
      ogrenci_id: seciliOgrenciId.value,
      donem_kodu: seciliDonemKodu.value,
    })
    aktifOneri.value = oneri
    if (oneri.durum === 'BOS' || oneri.detaylar.length === 0) {
      seciliKodlar.value = []
      bilgiMesaji.value =
        'Mevcut kurallara uygun bir öneri üretilemedi. Dönem Planı ekranından manuel seçim yapabilirsiniz.'
    } else {
      secimleriHazirla(oneri)
    }
  } catch (err) {
    hataMesaji.value = hataMesajiniCevir(err)
  } finally {
    // Başarısız istek de geçmişte görünür (FR-08.3).
    void gecmisiYukle()
    yukleniyor.value = false
  }
}

function ornekOneriYukle() {
  hataMesaji.value = null
  bilgiMesaji.value = null
  demoModu.value = true

  const donemKodu = seciliDonemKodu.value || '2027-BAHAR'
  const ogrenciId = seciliOgrenciId.value ?? 1
  const ornek: AiOneriDto = {
    id: 9001,
    ogrenci_id: ogrenciId,
    donem_kodu: donemKodu,
    durum: 'BEKLIYOR',
    genel_gerekce:
      'Yapay zekâ ve veri odaklı hedefiniz için ön koşulları tamamlanmış çekirdek dersler önceliklendirildi; katalog dışı öneri kural motorunca engellendi.',
    belirsizlik: 'DUSUK',
    belirsizlik_nedeni: null,
    uyarilar: ['BIL306 Bilgi Güvenliği, BIL304 ile aynı saatte olduğu için önerilmedi.'],
    ogrenme_onerileri: [
      {
        baslik: 'Python veri kütüphaneleri tekrarı',
        aciklama: 'Dönem başında NumPy ve pandas temel işlemlerini gözden geçirin.',
        ilgili_ders: 'BIL304',
      },
      {
        baslik: 'Mini sınıflandırma projesi',
        aciklama: 'Sentetik bir tablo veri seti üzerinde uçtan uca model değerlendirmesi yapın.',
        ilgili_ders: 'BIL308',
      },
    ],
    model_adi: 'gemini-2.5-flash',
    model_surumu: 'preview-demo',
    prompt_surumu: 'prompt_v1',
    olusturma_zamani: new Date().toISOString(),
    tavsiye_etiketi: SABIT_TAVSIYE_ETIKETI,
    tumunu_kabul_edilebilir: true,
    detaylar: [
      {
        id: 1,
        onerilen_kod: 'BIL304',
        ders_adi: 'Makine Öğrenmesi',
        akts: 6,
        oncelik: 1,
        gerekce:
          'Yapay zekâ ve yüksek lisans hedefinizin çekirdek dersidir; ön koşul dersleriniz tamamlanmıştır.',
        kullanilan_girdiler: ['hedef', 'ilgi:yapay-zeka', 'tamamlanan:BIL307', 'tamamlanan:MAT201'],
        kural_durumu: 'UYGUN',
        kural_ihlalleri: [],
      },
      {
        id: 2,
        onerilen_kod: 'BIL308',
        ders_adi: 'Veri Madenciliği',
        akts: 5,
        oncelik: 2,
        gerekce:
          'Veri ilgi alanınızla örtüşür ve makine öğrenmesi projeleri için veri hazırlama pratiği sağlar.',
        kullanilan_girdiler: ['ilgi:veri', 'hedef', 'tamamlanan:IST201', 'tamamlanan:BIL204'],
        kural_durumu: 'UYARI',
        kural_ihlalleri: [
          {
            kural: 'KR-03',
            seviye: 'UYARI',
            mesaj: 'Önerilen seçmeli derslerle birlikte haftalık yoğunluk kontrol edilmelidir.',
          },
        ],
      },
      {
        id: 3,
        onerilen_kod: 'BIL999',
        ders_adi: 'Katalog Dışı Öneri',
        akts: 0,
        oncelik: 3,
        gerekce: 'Örnek: katalogda bulunmayan bir ders önerisi.',
        kullanilan_girdiler: ['hedef'],
        kural_durumu: 'ENGEL',
        kural_ihlalleri: [
          {
            kural: 'KR-08',
            seviye: 'ENGEL',
            ders: 'BIL999',
            mesaj: 'BIL999 ders kataloğunda bulunmadığı için plana eklenemez.',
          },
        ],
      },
    ],
  }

  aktifOneri.value = ornek
  secimleriHazirla(ornek)
}

async function planaDersleriEkle(eklenecekKodlar: string[], kaynakOneriId: number | null) {
  const donemKodu = aktifOneri.value?.donem_kodu
  if (seciliOgrenciId.value === null || !donemKodu || eklenecekKodlar.length === 0) {
    return
  }
  const q = new URLSearchParams({
    ogrenci_id: String(seciliOgrenciId.value),
    donem_kodu: donemKodu,
  })
  const mevcutYanit = await apiGet<{ plan: DonemPlaniDto | null }>(`/planlar?${q.toString()}`)
  const mevcutKodlar = mevcutYanit.plan?.ders_kodlari ?? []
  const birlesikKodlar = [...new Set([...mevcutKodlar, ...eklenecekKodlar])]

  await apiSend<DonemPlaniDto>('/planlar', 'PUT', {
    ogrenci_id: seciliOgrenciId.value,
    donem_kodu: donemKodu,
    ders_kodlari: birlesikKodlar,
    durum: 'TASLAK',
    kaynak_oneri_id: kaynakOneriId,
  })
}

async function kararUygula(karar: 'KABUL' | 'DUZENLENDI' | 'RET') {
  if (!aktifOneri.value) return
  kararKaydediliyor.value = true
  hataMesaji.value = null
  bilgiMesaji.value = null

  const secilenGecerliKodlar =
    karar === 'RET'
      ? []
      : karar === 'KABUL'
        ? eklenebilirOgeler.value.map((d) => d.onerilen_kod)
        : seciliKodlar.value.filter((kod) =>
            eklenebilirOgeler.value.some((d) => d.onerilen_kod === kod),
          )

  if (karar !== 'RET' && secilenGecerliKodlar.length === 0) {
    hataMesaji.value = 'Plana eklemek için en az bir uygun ders seçmelisiniz.'
    kararKaydediliyor.value = false
    return
  }

  const ogeKararlari = aktifOneri.value.detaylar.map((d) => ({
    onerilen_kod: d.onerilen_kod,
    kullanici_karari:
      d.kural_durumu !== 'ENGEL' && secilenGecerliKodlar.includes(d.onerilen_kod)
        ? ('KABUL' as const)
        : ('RET' as const),
  }))

  try {
    if (!demoModu.value) {
      await apiSend(`/oneriler/${aktifOneri.value.id}/karar`, 'PATCH', {
        durum: karar,
        ogeler: ogeKararlari,
      })
      if (karar !== 'RET') {
        await planaDersleriEkle(secilenGecerliKodlar, aktifOneri.value.id)
      }
    }

    aktifOneri.value = {
      ...aktifOneri.value,
      durum: karar,
      karar_zamani: new Date().toISOString(),
      detaylar: aktifOneri.value.detaylar.map((d) => ({
        ...d,
        kullanici_karari:
          ogeKararlari.find((o) => o.onerilen_kod === d.onerilen_kod)?.kullanici_karari ?? 'RET',
      })),
    }

    if (karar === 'RET') {
      bilgiMesaji.value =
        'Öneri reddedildi ve kararınız kaydedildi. Dönem Planı ekranından manuel seçim yapabilirsiniz.'
    } else if (karar === 'KABUL') {
      bilgiMesaji.value = demoModu.value
        ? `Önizleme: ${secilenGecerliKodlar.join(', ')} dersleri kabul edildi (⛔ engelli dersler dışarıda bırakıldı).`
        : `Öneri kabul edildi ve ${secilenGecerliKodlar.join(', ')} dersleri dönem planınıza taslak olarak eklendi.`
    } else {
      bilgiMesaji.value = demoModu.value
        ? `Önizleme: Seçtiğiniz ${secilenGecerliKodlar.join(', ')} dersleri için düzenleme kararı kaydedildi.`
        : `Düzenlenen seçim (${secilenGecerliKodlar.join(', ')}) dönem planınıza taslak olarak eklendi.`
    }
  } catch (err) {
    hataMesaji.value = hataMesajiniCevir(err)
  } finally {
    if (!demoModu.value) void gecmisiYukle()
    kararKaydediliyor.value = false
  }
}

function kuralRozetiMetni(durum: AiOneriDetayDto['kural_durumu']): string {
  if (durum === 'UYGUN') return '✅ Uygun'
  if (durum === 'UYARI') return '⚠️ Uyarı'
  return '⛔ Kural İhlali'
}

function kuralRozetiSinifi(durum: AiOneriDetayDto['kural_durumu']): string {
  if (durum === 'UYGUN') return 'badge-success'
  if (durum === 'UYARI') return 'badge-warn'
  return 'badge-danger'
}

onMounted(async () => {
  try {
    const [ogrList, donemList] = await Promise.all([
      apiGet<OgrenciOzeti[]>('/ogrenciler'),
      apiGet<DonemOzeti[]>('/donemler'),
    ])
    ogrenciler.value = Array.isArray(ogrList) ? ogrList : []
    donemler.value = Array.isArray(donemList) ? donemList : []
    if (ogrenciler.value.length > 0) {
      seciliOgrenciId.value = ogrenciler.value[0]!.id
    }
    if (donemler.value.length > 0) {
      seciliDonemKodu.value = varsayilanDonemKodu(donemler.value)
    }
  } catch (err) {
    hataMesaji.value = hataMesajiniCevir(err)
  }
})
</script>

<template>
  <section class="ai-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">AI Öneriler</h1>
        <p class="page-subtitle">
          Hedef ve akademik geçmişinize göre gerekçeli ders ve öğrenme tavsiyeleri alın.
        </p>
      </div>

      <div class="selectors">
        <div v-if="ogrenciler.length > 1" class="form-field">
          <label for="ai-ogrenci-sec">Öğrenci</label>
          <select id="ai-ogrenci-sec" v-model.number="seciliOgrenciId" class="form-control">
            <option v-for="o in ogrenciler" :key="o.id" :value="o.id">
              {{ o.takma_ad }} ({{ o.sinif }}. Sınıf)
            </option>
          </select>
        </div>

        <div v-if="donemler.length > 0" class="form-field">
          <label for="ai-donem-sec">Dönem</label>
          <select id="ai-donem-sec" v-model="seciliDonemKodu" class="form-control">
            <option v-for="d in donemler" :key="d.id" :value="d.kod">
              {{ donemAdi(d.kod) }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <!-- AC-13 / FR-07.1: Sabit tavsiye etiketi her görünümde bulunur -->
    <div class="alert alert-warn disclaimer-banner" role="note" data-testid="tavsiye-etiketi">
      <strong>{{ SABIT_TAVSIYE_ETIKETI }}</strong>
      <span>
        Önerilen her ders kural denetiminden geçer; kural ihlali (⛔) olan dersler
        plana eklenemez.
      </span>
    </div>

    <div class="card control-card">
      <div class="control-actions">
        <button
          type="button"
          class="btn btn-primary"
          :disabled="
            cevrimdisi || yukleniyor || seciliOgrenciId === null || !seciliDonemKodu
          "
          @click="yeniOneriAl"
        >
          {{ yukleniyor ? 'AI önerisi hazırlanıyor…' : 'Yeni AI Önerisi Al' }}
        </button>

        <button
          type="button"
          class="btn btn-secondary"
          :disabled="yukleniyor"
          @click="ornekOneriYukle"
        >
          Örnek Öneriyle Önizle
        </button>

        <button
          type="button"
          class="btn btn-secondary"
          :aria-expanded="veriBilgisiAcik"
          @click="veriBilgisiAcik = !veriBilgisiAcik"
        >
          Hangi verilerim AI'a gönderiliyor?
        </button>
      </div>

      <div v-if="veriBilgisiAcik" class="privacy-box">
        <p>
          <strong>Gönderilenler:</strong> Maskelenmiş hedef metni, ilgi alanı etiketleri, sınıf,
          tamamlanan/kalınan ders kodları ve kural motorunun ön filtresinden geçen aday dersler.
        </p>
        <p>
          <strong>Gönderilmeyenler:</strong> Öğrenci kimliği, takma ad, danışman bilgisi, harf
          notları ve GNO hiçbir zaman AI servisine gönderilmez.
        </p>
      </div>
    </div>

    <!-- AC-06 / FR-09: Güvenli hata akışı + manuel planlama bağlantısı -->
    <div v-if="hataMesaji" class="alert alert-danger error-box" role="alert">
      <p>{{ hataMesaji }}</p>
      <RouterLink to="/donem-plani" class="btn btn-secondary">
        Manuel Dönem Planına Git →
      </RouterLink>
    </div>

    <div v-if="bilgiMesaji" class="alert alert-info" role="status">
      {{ bilgiMesaji }}
    </div>

    <div v-if="yukleniyor" class="card" aria-busy="true">
      <p class="muted">Yapay zekâ önerisi hazırlanıyor ve kurallara göre denetleniyor…</p>
    </div>

    <template v-else-if="aktifOneri">
      <article class="card summary-card">
        <div class="summary-top">
          <div>
            <h2>Öneri Özeti · {{ donemAdi(aktifOneri.donem_kodu) }}</h2>
            <p class="meta-line">
              Model: <code>{{ aktifOneri.model_adi }}</code> ({{ aktifOneri.model_surumu }}) ·
              Prompt: <code>{{ aktifOneri.prompt_surumu }}</code>
            </p>
          </div>
          <div class="summary-badges">
            <span v-if="demoModu" class="badge badge-info">Önizleme Modu</span>
            <span
              v-if="aktifOneri.belirsizlik"
              class="badge"
              :class="aktifOneri.belirsizlik === 'DUSUK' ? 'badge-info' : 'badge-warn'"
            >
              Belirsizlik: {{ BELIRSIZLIK[aktifOneri.belirsizlik] }}
            </span>
            <span class="badge" :class="ONERI_DURUMU[aktifOneri.durum].sinif">
              {{ ONERI_DURUMU[aktifOneri.durum].metin }}
            </span>
          </div>
        </div>

        <p v-if="aktifOneri.genel_gerekce" class="rationale-text">
          {{ aktifOneri.genel_gerekce }}
        </p>
        <p v-if="aktifOneri.belirsizlik_nedeni" class="muted">
          <strong>Belirsizlik nedeni:</strong> {{ aktifOneri.belirsizlik_nedeni }}
        </p>

        <ul v-if="aktifOneri.uyarilar.length > 0" class="warning-notes">
          <li v-for="(uyari, idx) in aktifOneri.uyarilar" :key="idx">⚠ {{ uyari }}</li>
        </ul>
      </article>

      <div class="rec-list">
        <article
          v-for="oge in aktifOneri.detaylar"
          :key="oge.onerilen_kod"
          class="card rec-card"
          :class="{
            'rec-engel': oge.kural_durumu === 'ENGEL',
            'rec-uyari': oge.kural_durumu === 'UYARI',
          }"
        >
          <div class="rec-header">
            <label class="rec-checkbox-label">
              <input
                type="checkbox"
                :checked="ogeSeciliMi(oge.onerilen_kod)"
                :disabled="oge.kural_durumu === 'ENGEL' || kararVerildiMi"
                :aria-label="`${oge.onerilen_kod} dersini seç`"
                @change="ogeSecimDegistir(oge)"
              />
              <span class="rec-title">
                #{{ oge.oncelik }} · <strong>{{ oge.onerilen_kod }}</strong>
                <template v-if="oge.ders_adi"> — {{ oge.ders_adi }}</template>
                <template v-if="oge.akts"> ({{ oge.akts }} AKTS)</template>
              </span>
            </label>

            <span class="badge" :class="kuralRozetiSinifi(oge.kural_durumu)">
              {{ kuralRozetiMetni(oge.kural_durumu) }}
            </span>
          </div>

          <p class="rec-rationale">{{ oge.gerekce }}</p>

          <!-- FR-07.5 / NFR-06: Bu öneride kullanılan bilgiler -->
          <div class="used-inputs">
            <span class="used-inputs-label">Bu öneride kullanılan bilgiler:</span>
            <div class="chip-row">
              <span v-for="(girdi, i) in oge.kullanilan_girdiler" :key="i" class="input-chip">
                {{ girdiMetni(girdi) }}
              </span>
            </div>
          </div>

          <ul v-if="oge.kural_ihlalleri.length > 0" class="item-violations">
            <li
              v-for="(ihlal, i) in oge.kural_ihlalleri"
              :key="i"
              :class="{ 'ihlal-uyari': ihlal.seviye === 'UYARI' }"
            >
              <strong>{{ ihlal.kural }} ({{ ihlal.seviye }}):</strong> {{ ihlal.mesaj }}
            </li>
          </ul>

          <p v-if="oge.kural_durumu === 'ENGEL'" class="blocked-note">
            Kurallara uymadığı için bu ders plana eklenemez.
          </p>
        </article>
      </div>

      <!-- Karar Çubuğu: Kabul / Düzenle / Ret (FR-07.3) -->
      <section class="card decision-bar" aria-label="Öneri karar seçenekleri">
        <button
          type="button"
          class="btn btn-primary"
          :disabled="cevrimdisi || kararKaydediliyor || kararVerildiMi || !tumunuKabulEdilebilir"
          @click="kararUygula('KABUL')"
        >
          ✓ Tümüyle Kabul Et
        </button>

        <button
          type="button"
          class="btn btn-secondary"
          :disabled="cevrimdisi || kararKaydediliyor || kararVerildiMi || seciliKodlar.length === 0"
          @click="kararUygula('DUZENLENDI')"
        >
          ✎ Düzenle (Seçilen {{ seciliKodlar.length }} Dersi Ekle)
        </button>

        <button
          type="button"
          class="btn btn-danger"
          :disabled="cevrimdisi || kararKaydediliyor || kararVerildiMi"
          @click="kararUygula('RET')"
        >
          ✕ Tümüyle Reddet
        </button>
      </section>

      <!-- Ders dışı öğrenme önerileri -->
      <section
        v-if="aktifOneri.ogrenme_onerileri.length > 0"
        class="card learning-card"
        aria-labelledby="ogrenme-baslik"
      >
        <h2 id="ogrenme-baslik">Ders Dışı Öğrenme Önerileri</h2>
        <ul class="learning-list">
          <li v-for="(item, idx) in aktifOneri.ogrenme_onerileri" :key="idx">
            <strong>{{ item.baslik }}</strong>
            <span v-if="item.ilgili_ders" class="badge badge-info">{{ item.ilgili_ders }}</span>
            <p>{{ item.aciklama }}</p>
          </li>
        </ul>
      </section>
    </template>

    <OneriGecmisi :oneriler="gecmis" :hata="gecmisHatasi" @ac="gecmistenAc" />
  </section>
</template>

<style scoped>
.ai-page {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.disclaimer-banner {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.control-card {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.control-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

@media (max-width: 599px) {
  .control-actions .btn {
    width: 100%;
  }
}

.privacy-box {
  padding: 0.8rem;
  border-radius: var(--radius-sm);
  background: var(--bg-page);
  border: 1px solid var(--border-subtle);
  font-size: 0.86rem;
  color: var(--text-secondary);
}

.privacy-box p {
  margin: 0.25rem 0;
}

.error-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.error-box p {
  margin: 0;
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.summary-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.65rem;
}

.summary-top h2,
.learning-card h2 {
  margin: 0;
  font-size: 1.08rem;
}

.summary-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.meta-line {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.rationale-text {
  margin: 0;
  font-size: 0.92rem;
  color: var(--text-primary);
}

.warning-notes {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.86rem;
  color: var(--warn-text);
}

.rec-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.rec-card {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.rec-engel {
  border-color: var(--danger-border);
  background: #fef2f2;
}

.rec-uyari {
  border-color: var(--warn-border);
}

.rec-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.rec-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 44px;
  cursor: pointer;
}

.rec-checkbox-label input {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.rec-title {
  font-size: 0.96rem;
}

.rec-rationale {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.used-inputs {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.used-inputs-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.input-chip {
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  background: var(--bg-muted);
  border: 1px solid var(--border-subtle);
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.item-violations {
  margin: 0;
  padding-left: 1.15rem;
  font-size: 0.84rem;
  color: var(--danger-text);
}

.item-violations .ihlal-uyari {
  color: var(--warn-text);
}

.blocked-note {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--danger-text);
}

.decision-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.decision-bar .btn {
  flex: 1 1 200px;
}

.learning-list {
  list-style: none;
  margin: 0.75rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.learning-list li {
  padding: 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--bg-page);
  border: 1px solid var(--border-subtle);
}

.learning-list .badge {
  margin-left: 0.5rem;
}

.learning-list p {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.muted {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.9rem;
}
</style>
