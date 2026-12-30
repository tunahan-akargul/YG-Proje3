import { setTimeout as bekle } from 'node:timers/promises'
import { aiYanitiniDogrula, type DogrulamaBaglami, type DogrulanmisOneri } from './dogrulama.js'
import type { AiGirdisi } from './girdi.js'
import { AiHatasi } from './hatalar.js'
import { ciktiSemasi, kullaniciMesaji, PROMPT_SURUMU, SISTEM_MESAJI } from './prompt.js'
import type { AiIstegi, AiSaglayici, AiYaniti } from './saglayici.js'

export const ZAMAN_ASIMI_MS = 15_000
// Sağlayıcı yoğunken (HTTP 503) bu sürelerle artarak beklenir; bir öneri en fazla 4 istek harcar.
const YOGUNLUK_BEKLEMELERI_MS = [1_000, 2_000, 3_000]
// Şemaya uymayan yanıtta (D-1) yalnızca bir kez yeniden denenir.
const EN_FAZLA_SEMA_HATASI = 2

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

/** İstek gönderir; sağlayıcı yoğunsa kalan bekleme hakları ve süre bitene kadar yeniden dener. */
async function yogunluktaDene(
  saglayici: AiSaglayici,
  istek: AiIstegi,
  beklemeler: number[],
): Promise<AiYaniti> {
  for (;;) {
    try {
      return await saglayici.uret(istek)
    } catch (err) {
      const sure = err instanceof AiHatasi && err.kod === 'YOGUN' ? beklemeler.shift() : undefined
      if (sure === undefined) throw err
      try {
        await bekle(sure, undefined, { signal: istek.sinyal })
      } catch {
        throw err // Süre beklerken doldu; asıl neden yoğunluktur.
      }
    }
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

  // Süre bütün denemelerin toplamıdır: kullanıcı en fazla 15 sn bekler.
  const sinyal = AbortSignal.timeout(ZAMAN_ASIMI_MS)
  const baslangic = Date.now()

  const beklemeler = [...YOGUNLUK_BEKLEMELERI_MS]
  const istek: AiIstegi = {
    sistem: SISTEM_MESAJI,
    kullanici: kullaniciMesaji(girdi),
    cikti_semasi: ciktiSemasi(adayKodlari),
    sinyal,
  }

  for (let deneme = 1; deneme <= EN_FAZLA_SEMA_HATASI; deneme++) {
    // Beklemeler iki turda ortaktır; şema denemesi yoğunluk hakkından düşülür.
    const yanit = await yogunluktaDene(saglayici, istek, beklemeler)
    const sonuc = aiYanitiniDogrula(yanit.metin, baglam)
    // Günlükte hedef metni, istek gövdesi ve yanıt yer almaz (ai-tasarimi.md §9).
    console.info(
      `[ai] deneme=${deneme} sure_ms=${Date.now() - baslangic} token=${yanit.token ?? '-'} sonuc=${sonuc.gecerli ? 'GECERLI' : 'SEMA'}`,
    )
    if (!sonuc.gecerli) {
      console.warn('[ai] şema sorunları:', sonuc.sorunlar.map((s) => `${s.yol}:${s.kod}`).join(', '))
      // Hiç bekleme hakkı kalmadıysa 4 istek harcanmıştır.
      if (beklemeler.length === 0) break
      beklemeler.pop()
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
