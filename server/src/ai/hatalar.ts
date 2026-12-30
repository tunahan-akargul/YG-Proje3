// AI akışının hata kodları ve kullanıcıya gösterilecek güvenli mesajlar (ai-tasarimi.md §6, FR-09).
// Mesajlarda sağlayıcı yanıtı, yığın izi veya anahtar bilgisi bulunmaz.

/** Sağlayıcı çağrısından doğan hatalar; veri tabanındaki HataKodu enum'u ile aynıdır. */
export const SAGLAYICI_HATALARI = ['ZAMAN_ASIMI', 'AG_HATASI', 'KOTA', 'YETKI', 'SEMA'] as const
export type SaglayiciHataKodu = (typeof SAGLAYICI_HATALARI)[number]
export type AiHataKodu =
  | SaglayiciHataKodu
  | 'YOGUN'
  | 'GUNLUK_SINIR'
  | 'AI_KAPALI'
  | 'ISTEK_SURUYOR'

export const AI_HATALARI: Record<AiHataKodu, { durum: number; mesaj: string }> = {
  ZAMAN_ASIMI: {
    durum: 504,
    mesaj: 'AI şu anda yanıt vermiyor. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  AG_HATASI: {
    durum: 503,
    mesaj: 'AI şu anda yanıt vermiyor. Planınızı manuel olarak oluşturabilirsiniz.',
  },
  // Sağlayıcı HTTP 503 döndü: kısa süre sonra yeniden denenebilir.
  YOGUN: {
    durum: 503,
    mesaj:
      "Google'ın AI servisi şu anda yoğun. Yaklaşık yarım dakika sonra tekrar deneyin veya planınızı manuel olarak oluşturun.",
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

/** Kayda yazılacak kod; sağlayıcı hatası değilse null. Yoğunluk, enum'da AG_HATASI kapsamındadır. */
export function kayitKodu(kod: AiHataKodu): SaglayiciHataKodu | null {
  if (kod === 'YOGUN') return 'AG_HATASI'
  return SAGLAYICI_HATALARI.find((k) => k === kod) ?? null
}

export class AiHatasi extends Error {
  readonly kod: AiHataKodu

  constructor(kod: AiHataKodu) {
    super(kod)
    this.name = 'AiHatasi'
    this.kod = kod
  }
}
