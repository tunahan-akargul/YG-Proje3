import { setTimeout as bekle } from 'node:timers/promises'
import { aiYanitiniDogrula, type DogrulamaBaglami, type DogrulanmisOneri } from './dogrulama.js'
import type { AiGirdisi } from './girdi.js'
import { AiHatasi } from './hatalar.js'
import { ciktiSemasi, kullaniciMesaji, PROMPT_SURUMU, SISTEM_MESAJI } from './prompt.js'
import type { AiIstegi, AiSaglayici, AiYaniti } from './saglayici.js'

export const ZAMAN_ASIMI_MS = 15_000
// Şemaya uymayan yanıtta (D-1) veya sağlayıcı yoğunken (HTTP 503) yeniden denenir.
// Sınır ikisi için ortaktır: bir öneri en fazla iki istek harcar.
const EN_FAZLA_DENEME = 2
const YOGUNLUK_BEKLEME_MS = 1_000

export interface UretilenOneri extends DogrulanmisOneri {
  model_adi: string
  model_surumu: string
  prompt_surumu: string
}

/**
 * Alınabilecek ders kalmadığında gösterilecek boş sonuç. AI'a sorulacak bir şey olmadığı için
 * istek yapılmaz, kota harcanmaz ve kayıt oluşturulmaz.
 */
export function adaysizSonuc(model: string, baglam: DogrulamaBaglami): UretilenOneri {
  const sonuc = aiYanitiniDogrula(
    JSON.stringify({
      oneriler: [],
      genel_gerekce: 'Bu dönem kurallara göre eklenebilecek ders bulunmuyor.',
      belirsizlik: 'DUSUK',
    }),
    baglam,
  )
  if (!sonuc.gecerli) throw new AiHatasi('SEMA')
  return { ...sonuc.oneri, model_adi: model, model_surumu: model, prompt_surumu: PROMPT_SURUMU }
}

/** Sağlayıcı yoğunsa ve deneme hakkı varsa kısa süre bekleyip null döner; diğer hatalar fırlatılır. */
async function dene(
  saglayici: AiSaglayici,
  istek: AiIstegi,
  sonDeneme: boolean,
): Promise<AiYaniti | null> {
  try {
    return await saglayici.uret(istek)
  } catch (err) {
    if (sonDeneme || !(err instanceof AiHatasi && err.yogunluk)) throw err
    await bekle(YOGUNLUK_BEKLEME_MS)
    if (istek.sinyal.aborted) throw new AiHatasi('ZAMAN_ASIMI')
    return null
  }
}

/**
 * AI'ı çağırır ve yanıtı şema + kural motoruyla doğrular.
 * Başarısızlıkta AiHatasi fırlatır; doğrulanmamış AI metni hiçbir yoldan dışarı çıkmaz.
 */
export async function oneriUret(
  saglayici: AiSaglayici,
  girdi: AiGirdisi,
  baglam: DogrulamaBaglami,
): Promise<UretilenOneri> {
  const adayKodlari = girdi.aday_dersler.map((d) => d.kod)
  const kimlik = { model_adi: saglayici.model_adi, prompt_surumu: PROMPT_SURUMU }

  // Süre iki denemenin toplamı içindir: kullanıcı en fazla 15 sn bekler.
  const sinyal = AbortSignal.timeout(ZAMAN_ASIMI_MS)
  const baslangic = Date.now()

  for (let deneme = 1; deneme <= EN_FAZLA_DENEME; deneme++) {
    const yanit = await dene(
      saglayici,
      {
        sistem: SISTEM_MESAJI,
        kullanici: kullaniciMesaji(girdi),
        cikti_semasi: ciktiSemasi(adayKodlari),
        sinyal,
      },
      deneme === EN_FAZLA_DENEME,
    )
    if (!yanit) continue
    const sonuc = aiYanitiniDogrula(yanit.metin, baglam)
    // Günlükte hedef metni, istek gövdesi ve yanıt yer almaz (ai-tasarimi.md §9).
    console.info(
      `[ai] deneme=${deneme} sure_ms=${Date.now() - baslangic} token=${yanit.token ?? '-'} sonuc=${sonuc.gecerli ? 'GECERLI' : 'SEMA'}`,
    )
    if (!sonuc.gecerli) {
      console.warn('[ai] şema sorunları:', sonuc.sorunlar.map((s) => `${s.yol}:${s.kod}`).join(', '))
      continue
    }
    const adayDisi = [
      ...sonuc.oneri.katalog_disi_kodlar,
      ...sonuc.oneri.detaylar.map((d) => d.onerilen_kod).filter((k) => !adayKodlari.includes(k)),
    ]
    if (adayDisi.length > 0) console.warn('[ai] aday dışı öneri:', adayDisi.join(', ')) // D-2, D-3
    return { ...sonuc.oneri, ...kimlik, model_surumu: yanit.model_surumu }
  }
  throw new AiHatasi('SEMA')
}
