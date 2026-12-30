import { z } from 'zod'
import {
  kontrolEt,
  VARSAYILAN_PARAMETRELER,
  type Ihlal,
  type KontrolGirdisi,
  type KontrolSonucu,
  type KuralParametreleri,
} from '../rules/index.js'

const dersKodu = z.string().regex(/^[A-Z]{3}[0-9]{3}$/)
const kullanilanGirdi = z
  .string()
  .regex(
    /^(hedef|sinif|ilgi:[a-z\-]+|tamamlanan:[A-Z]{3}[0-9]{3}|kalinan:[A-Z]{3}[0-9]{3}|kisit:[a-z_]+)$/,
  )

export const aiCiktiSemasi = z.strictObject({
  oneriler: z
    .array(
      z.strictObject({
        ders_kodu: dersKodu,
        oncelik: z.number().int().min(1).max(8),
        gerekce: z.string().min(20).max(400),
        kullanilan_girdiler: z.array(kullanilanGirdi).min(1),
      }),
    )
    .max(8),
  genel_gerekce: z.string().min(10).max(600),
  ogrenme_onerileri: z
    .array(
      z.strictObject({
        baslik: z.string().max(80),
        aciklama: z.string().max(300),
        ilgili_ders: dersKodu.optional(),
      }),
    )
    .max(5)
    .optional(),
  uyarilar: z.array(z.string().max(200)).max(5).optional(),
  belirsizlik: z.enum(['DUSUK', 'ORTA', 'YUKSEK']),
  belirsizlik_nedeni: z.string().max(300).optional(),
})

export type AiCikti = z.infer<typeof aiCiktiSemasi>
export type OneriKuralDurumu = 'UYGUN' | 'UYARI' | 'ENGEL'

export interface DogrulamaBaglami extends Omit<KontrolGirdisi, 'plan_ders_kodlari'> {
  mevcut_plan_kodlari: string[]
}

export interface DogrulanmisOge {
  onerilen_kod: string
  ders_adi: string
  akts: number
  oncelik: number
  gerekce: string
  kullanilan_girdiler: string[]
  kural_durumu: OneriKuralDurumu
  kural_ihlalleri: Ihlal[]
}

export interface DogrulanmisOneri {
  durum: 'BEKLIYOR' | 'BOS'
  genel_gerekce: string
  belirsizlik: AiCikti['belirsizlik']
  belirsizlik_nedeni: string | null
  uyarilar: string[]
  ogrenme_onerileri: NonNullable<AiCikti['ogrenme_onerileri']>
  detaylar: DogrulanmisOge[]
  katalog_disi_kodlar: string[]
  kontrol: KontrolSonucu
  tumunu_kabul_edilebilir: boolean
}

export interface SemaSorunu {
  yol: string
  kod: string
}

export type DogrulamaSonucu =
  | { gecerli: true; oneri: DogrulanmisOneri }
  | { gecerli: false; hata_kodu: 'SEMA'; sorunlar: SemaSorunu[] }

function jsonCoz(hamYanit: string): { deger: unknown } | null {
  try {
    return { deger: JSON.parse(hamYanit) }
  } catch {
    return null
  }
}

function tekillestir(oneriler: AiCikti['oneriler']): AiCikti['oneriler'] {
  const gorulen = new Set<string>()
  return [...oneriler]
    .sort((a, b) => a.oncelik - b.oncelik)
    .filter((o) => {
      if (gorulen.has(o.ders_kodu)) return false
      gorulen.add(o.ders_kodu)
      return true
    })
}

function kurallarlaDenetle(
  cikti: AiCikti,
  baglam: DogrulamaBaglami,
  parametreler: KuralParametreleri,
): DogrulanmisOneri {
  const { mevcut_plan_kodlari, ...kuralVerisi } = baglam
  const planiDenetle = (plan_ders_kodlari: string[]) =>
    kontrolEt({ ...kuralVerisi, plan_ders_kodlari }, parametreler)

  const katalog = new Map(baglam.katalog.map((d) => [d.kod, d]))
  const detaylar: DogrulanmisOge[] = []
  const katalog_disi_kodlar: string[] = []
  let uygunPlan = [...mevcut_plan_kodlari]

  for (const oneri of tekillestir(cikti.oneriler)) {
    const kod = oneri.ders_kodu
    const ders = katalog.get(kod)
    if (!ders) {
      katalog_disi_kodlar.push(kod)
      continue
    }

    const { ihlaller } = planiDenetle([...uygunPlan, kod])
    const dersIhlalleri = ihlaller.filter((i) => i.ders === kod)
    const planIhlalleri = ihlaller
      .filter(
        (i) => i.kural === 'KR-02' || (i.kural === 'KR-04' && i.ders?.split('+').includes(kod)),
      )
      .map((i): Ihlal => ({ ...i, seviye: 'UYARI' }))
    const kural_ihlalleri = [...dersIhlalleri, ...planIhlalleri]

    let kural_durumu: OneriKuralDurumu = 'UYGUN'
    if (dersIhlalleri.some((i) => i.seviye === 'ENGEL')) kural_durumu = 'ENGEL'
    else if (kural_ihlalleri.length > 0) kural_durumu = 'UYARI'
    if (kural_durumu === 'UYGUN') uygunPlan = [...uygunPlan, kod]

    detaylar.push({
      onerilen_kod: kod,
      ders_adi: ders.ad,
      akts: ders.akts,
      oncelik: oneri.oncelik,
      gerekce: oneri.gerekce,
      kullanilan_girdiler: oneri.kullanilan_girdiler,
      kural_durumu,
      kural_ihlalleri,
    })
  }

  const eklenebilir = detaylar.filter((d) => d.kural_durumu !== 'ENGEL').map((d) => d.onerilen_kod)
  const kontrol = planiDenetle([...mevcut_plan_kodlari, ...eklenebilir])

  return {
    durum: eklenebilir.length > 0 ? 'BEKLIYOR' : 'BOS',
    genel_gerekce: cikti.genel_gerekce,
    belirsizlik: cikti.belirsizlik,
    belirsizlik_nedeni: cikti.belirsizlik_nedeni ?? null,
    uyarilar: cikti.uyarilar ?? [],
    ogrenme_onerileri: (cikti.ogrenme_onerileri ?? []).map(({ ilgili_ders, ...o }) =>
      ilgili_ders !== undefined && katalog.has(ilgili_ders) ? { ...o, ilgili_ders } : o,
    ),
    detaylar,
    katalog_disi_kodlar,
    kontrol,
    tumunu_kabul_edilebilir: eklenebilir.length > 0 && kontrol.kesinlestirilebilir,
  }
}

export function aiYanitiniDogrula(
  hamYanit: string,
  baglam: DogrulamaBaglami,
  parametreler: KuralParametreleri = VARSAYILAN_PARAMETRELER,
): DogrulamaSonucu {
  const json = jsonCoz(hamYanit)
  if (!json) {
    return { gecerli: false, hata_kodu: 'SEMA', sorunlar: [{ yol: '', kod: 'invalid_json' }] }
  }
  const cikti = aiCiktiSemasi.safeParse(json.deger)
  if (!cikti.success) {
    return {
      gecerli: false,
      hata_kodu: 'SEMA',
      sorunlar: cikti.error.issues.map((i) => ({ yol: i.path.join('.'), kod: i.code })),
    }
  }
  return { gecerli: true, oneri: kurallarlaDenetle(cikti.data, baglam, parametreler) }
}
