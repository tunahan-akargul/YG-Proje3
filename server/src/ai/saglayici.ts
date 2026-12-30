// Değiştirilebilir AI sağlayıcısı. Yeni bir sağlayıcı eklemek için AiSaglayici arayüzünü
// uygulayan bir fonksiyon yazıp saglayiciSec() içine eklemek yeterlidir.
import { AiHatasi } from './hatalar.js'

export interface AiIstegi {
  sistem: string
  kullanici: string
  cikti_semasi: object
  sinyal: AbortSignal
}

export interface AiYaniti {
  metin: string
  /** Yanıtı üreten model; sağlayıcı bildirmezse istenen model. */
  model_surumu: string
  token: number | null
}

export interface AiSaglayici {
  model_adi: string
  uret(istek: AiIstegi): Promise<AiYaniti>
}

const GEMINI_UCU = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const GEMINI_VARSAYILAN_MODEL = 'gemini-3.5-flash-lite'

interface GeminiYaniti {
  model?: string
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[]
  usage?: { total_tokens?: number }
}

async function hatayaCevir(res: Response): Promise<AiHatasi> {
  if (res.status === 429) return new AiHatasi('KOTA')
  if (res.status === 401 || res.status === 403) return new AiHatasi('YETKI')
  // Gemini geçersiz anahtarı 400 ile de bildirebilir; gövde yalnızca bu ayrım için okunur, loglanmaz.
  if (res.status === 400 && /API[ _]key/i.test(await res.text().catch(() => ''))) {
    return new AiHatasi('YETKI')
  }
  return new AiHatasi(res.status === 503 ? 'YOGUN' : 'AG_HATASI')
}

export function geminiSaglayici(anahtar: string, model: string): AiSaglayici {
  return {
    model_adi: model,
    async uret({ sistem, kullanici, cikti_semasi, sinyal }) {
      try {
        const res = await fetch(GEMINI_UCU, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': anahtar },
          body: JSON.stringify({
            model,
            // Varsayılan true'dur; false olmazsa istek ve yanıt Google tarafında saklanır.
            store: false,
            system_instruction: sistem,
            input: kullanici,
            // Düşünme token'ları da bu sınıra dahildir. temperature güncel modellerde etkisizdir.
            generation_config: { thinking_level: 'low', max_output_tokens: 4096 },
            response_format: { type: 'text', mime_type: 'application/json', schema: cikti_semasi },
          }),
          signal: sinyal,
        })
        if (!res.ok) {
          console.warn(`[ai] sağlayıcı HTTP ${res.status} döndü`)
          throw await hatayaCevir(res)
        }
        const govde = (await res.json()) as GeminiYaniti
        const metin = (govde.steps ?? [])
          .filter((s) => s.type === 'model_output')
          .flatMap((s) => s.content ?? [])
          .map((c) => c.text ?? '')
          .join('')
        return {
          metin,
          model_surumu: govde.model ?? model,
          token: govde.usage?.total_tokens ?? null,
        }
      } catch (err) {
        if (err instanceof AiHatasi) throw err
        if (sinyal.aborted) throw new AiHatasi('ZAMAN_ASIMI')
        // Gövde JSON değilse bu bir bağlantı sorunu değil, anlaşılamayan yanıttır.
        throw new AiHatasi(err instanceof SyntaxError ? 'SEMA' : 'AG_HATASI')
      }
    },
  }
}

/** Yapılandırmaya göre sağlayıcı; AI kapalıysa veya anahtar yoksa null (NFR-05). */
export function saglayiciSec(ortam: NodeJS.ProcessEnv = process.env): AiSaglayici | null {
  const ad = ortam['AI_PROVIDER']?.trim().toLowerCase()
  const anahtar = ortam['AI_API_KEY']?.trim()
  if (ad !== 'gemini' || !anahtar) return null
  return geminiSaglayici(anahtar, ortam['AI_MODEL']?.trim() || GEMINI_VARSAYILAN_MODEL)
}
