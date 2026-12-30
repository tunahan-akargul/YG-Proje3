// AI akışının hata kodları ve kullanıcıya gösterilecek güvenli mesajlar (ai-tasarimi.md §6, FR-09).
// Mesajlarda sağlayıcı yanıtı, yığın izi veya anahtar bilgisi bulunmaz.

/** Sağlayıcı çağrısından doğan hatalar; veri tabanındaki HataKodu enum'u ile aynıdır. */
export const SAGLAYICI_HATALARI = ['ZAMAN_ASIMI', 'AG_HATASI', 'KOTA', 'YETKI', 'SEMA'] as const
export type SaglayiciHataKodu = (typeof SAGLAYICI_HATALARI)[number]
export type AiHataKodu = SaglayiciHataKodu | 'GUNLUK_SINIR' | 'AI_KAPALI' | 'ISTEK_SURUYOR'

export const AI_HATALARI: Record<AiHataKodu, { durum: number; mesaj: string }> = {
  ZAMAN_ASIMI: {
    durum: 504,
    mesaj: 'AI şu anda yanıt vermiyor. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  AG_HATASI: {
    durum: 503,
    mesaj: 'AI şu anda yanıt vermiyor. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  KOTA: { durum: 429, mesaj: 'AI kullanım sınırına ulaşıldı. Daha sonra tekrar deneyin.' },
  YETKI: {
    durum: 503,
    mesaj: 'AI önerisi geçici olarak kullanılamıyor. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  SEMA: {
    durum: 502,
    mesaj: "AI'dan anlaşılır bir yanıt alınamadı. Planınızı manuel olarak oluşturabilirsiniz.",
  },
  GUNLUK_SINIR: {
    durum: 429,
    mesaj: 'Bugünkü AI öneri hakkınızı kullandınız. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  AI_KAPALI: {
    durum: 503,
    mesaj: 'AI önerisi bu ortamda kapalı. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  ISTEK_SURUYOR: { durum: 409, mesaj: 'Devam eden bir AI isteğiniz var. Lütfen bekleyin.' },
}

export const saglayiciHatasiMi = (kod: AiHataKodu): kod is SaglayiciHataKodu =>
  (SAGLAYICI_HATALARI as readonly string[]).includes(kod)

export class AiHatasi extends Error {
  readonly kod: AiHataKodu
  /** Sağlayıcı "şu an yoğun" dediyse true; istek kısa süre sonra yeniden denenebilir. */
  readonly yogunluk: boolean

  constructor(kod: AiHataKodu, yogunluk = false) {
    super(kod)
    this.name = 'AiHatasi'
    this.kod = kod
    this.yogunluk = yogunluk
  }
}
