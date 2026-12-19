// Deterministik kural motoru (FR-05). AI, DB veya ağ kullanmaz; saf fonksiyon.
// Sıra ve ayrıntılar: docs/analiz/akademik-kurallar.md §2.1.
import {
  dakika,
  dakikaMetni,
  saatCakisirMi,
  gecerMi,
  hesaplaGno,
  oncekiKayitlar,
  planToplamAkts,
  sonNotlar,
  tamamlananAkts,
  ustAktsSiniri,
} from './hesaplamalar.js'
import { VARSAYILAN_PARAMETRELER, type KuralParametreleri } from './parametreler.js'
import type { Ihlal, KontrolGirdisi, KontrolSonucu } from './tipler.js'

// Kullanıcı mesajları için gün kısaltmalarının Türkçe adları (NFR-15).
const GUN_ADI: Record<string, string> = {
  PZT: 'Pazartesi',
  SAL: 'Salı',
  CAR: 'Çarşamba',
  PER: 'Perşembe',
  CUM: 'Cuma',
  CMT: 'Cumartesi',
  PAZ: 'Pazar',
}

export function kontrolEt(
  girdi: KontrolGirdisi,
  parametreler: KuralParametreleri = VARSAYILAN_PARAMETRELER,
): KontrolSonucu {
  const { katalog, donemler, donem_kodu } = girdi
  const planDonemi = donemler.find((d) => d.kod === donem_kodu)
  if (!planDonemi) throw new Error(`Bilinmeyen plan dönemi: ${donem_kodu}`)

  const katalogHaritasi = new Map(katalog.map((d) => [d.kod, d]))
  // V-02: yalnızca plan döneminden önceki kayıtlar; H-01 ile son notlar.
  const notlar = sonNotlar(oncekiKayitlar(girdi.ogrenci_kayitlari, donemler, donem_kodu), donemler)
  const gno = hesaplaGno(notlar, katalog, parametreler)
  const maxAkts = ustAktsSiniri(gno, parametreler)
  const tamamlanan = tamamlananAkts(notlar, katalog, parametreler)
  const gecti = (kod: string) => gecerMi(notlar.get(kod), parametreler)

  const ihlaller: Ihlal[] = []
  const ekle = (i: Ihlal) => ihlaller.push(i)

  // 1) KR-07: kod başına tek ihlal; mükerrer satırlar tekilleştirilir ve başka kurala girmez.
  const sayac = new Map<string, number>()
  for (const kod of girdi.plan_ders_kodlari) sayac.set(kod, (sayac.get(kod) ?? 0) + 1)
  for (const [kod, adet] of sayac) {
    if (adet > 1)
      ekle({
        kural: 'KR-07',
        seviye: 'ENGEL',
        ders: kod,
        mesaj: `${kod} planda birden fazla kez var.`,
      })
  }
  const tekil = [...sayac.keys()] // ilk görülme sırası korunur (KR-04 çift sırası için)

  // 2) KR-08: katalog dışı ders işaretlenir, sonraki kurallara girmez.
  const gecerli = tekil.filter((kod) => {
    if (katalogHaritasi.has(kod)) return true
    ekle({
      kural: 'KR-08',
      seviye: 'ENGEL',
      ders: kod,
      mesaj: `${kod} ders kataloğunda bulunamadı.`,
    })
    return false
  })
  const dersler = gecerli.map((k) => katalogHaritasi.get(k)!)

  // 3) Ders bazlı kurallar: KR-05, KR-06, KR-01, KR-09 (bir ders birden fazla ihlal üretebilir).
  for (const d of dersler) {
    if (d.acilma_donemi !== 'HER_IKISI' && d.acilma_donemi !== planDonemi.tip) {
      const acilan = d.acilma_donemi === 'GUZ' ? 'Güz' : 'Bahar'
      ekle({
        kural: 'KR-05',
        seviye: 'ENGEL',
        ders: d.kod,
        mesaj: `${d.kod} yalnızca ${acilan} döneminde açılır.`,
      })
    }
    if (gecti(d.kod)) {
      ekle({
        kural: 'KR-06',
        seviye: 'ENGEL',
        ders: d.kod,
        mesaj: `${d.kod} dersini daha önce başarıyla tamamladınız.`,
      })
    }
    // V-08: ön koşulla aynı dönemde alma yasak. Yalnızca önceki dönem notları sayıldığından
    // plandaki bir ders zaten "geçilmiş" görünmez; ayrıca özel işlem gerekmez.
    const eksik = d.onkosullar.filter((o) => !gecti(o))
    if (eksik.length > 0) {
      ekle({
        kural: 'KR-01',
        seviye: 'ENGEL',
        ders: d.kod,
        eksik_onkosullar: eksik,
        mesaj: `${d.kod} için ön koşul eksik: ${eksik.join(', ')}.`,
      })
    }
    if (d.min_tamamlanan_akts !== undefined && tamamlanan < d.min_tamamlanan_akts) {
      ekle({
        kural: 'KR-09',
        seviye: 'ENGEL',
        ders: d.kod,
        mesaj: `${d.kod} için en az ${d.min_tamamlanan_akts} AKTS tamamlamış olmalısınız (sizde: ${tamamlanan}).`,
      })
    }
  }

  // 4) Plan geneli: KR-02, KR-03, KR-04, KR-11, KR-10.
  const toplam = planToplamAkts(gecerli, katalog)
  if (toplam > maxAkts) {
    ekle({
      kural: 'KR-02',
      seviye: 'ENGEL',
      mesaj: `Toplam ${toplam} AKTS, sınırınız ${maxAkts} AKTS.`,
    })
  }
  if (toplam < parametreler.aktsAltSinir) {
    ekle({
      kural: 'KR-03',
      seviye: 'UYARI',
      mesaj: `Toplam ${toplam} AKTS; önerilen alt sınır ${parametreler.aktsAltSinir} AKTS.`,
    })
  }
  for (let i = 0; i < dersler.length; i++) {
    for (let j = i + 1; j < dersler.length; j++) {
      const a = dersler[i],
        b = dersler[j]
      // Çakışan oturum çifti H-07'nin kendi fonksiyonuyla bulunur (metin karşılaştırması
      // '9:00' gibi biçimlerde yanlış sonuç verirdi); ortak aralık dakika üzerinden hesaplanır.
      let oturum: { gun: string; bas: number; bit: number } | undefined
      for (const x of a.ders_saatleri) {
        const y = b.ders_saatleri.find((s) => saatCakisirMi(x, s))
        if (y) {
          oturum = {
            gun: x.gun,
            bas: Math.max(dakika(x.baslangic), dakika(y.baslangic)),
            bit: Math.min(dakika(x.bitis), dakika(y.bitis)),
          }
          break
        }
      }
      if (!oturum) continue
      ekle({
        kural: 'KR-04',
        seviye: 'ENGEL',
        ders: `${a.kod}+${b.kod}`,
        mesaj: `${a.kod} ile ${b.kod} ${GUN_ADI[oturum.gun] ?? oturum.gun} ${dakikaMetni(oturum.bas)}–${dakikaMetni(oturum.bit)} arasında çakışıyor.`,
      })
    }
  }
  if (girdi.plan_ders_kodlari.length === 0) {
    ekle({
      kural: 'KR-11',
      seviye: 'ENGEL',
      mesaj: 'Kesinleştirmek için plana en az bir ders ekleyin.',
    })
  }
  // KR-10 plandaki dersten değil, planda OLMAYAN dersten doğar. Plan kodlarının tamamına
  // (katalog dışı/mükerrer dahil) bakılır: ders planda varsa uyarı gerekmez.
  const planda = new Set(girdi.plan_ders_kodlari)
  for (const d of katalog) {
    const harf = notlar.get(d.kod)
    if (harf === undefined || gecerMi(harf, parametreler)) continue // yalnız son notu KALDI olanlar
    const acilir = d.acilma_donemi === 'HER_IKISI' || d.acilma_donemi === planDonemi.tip
    if (acilir && !planda.has(d.kod)) {
      ekle({
        kural: 'KR-10',
        seviye: 'UYARI',
        ders: d.kod,
        mesaj: `Daha önce kaldığınız ${d.kod} bu dönem açılıyor; plana eklemeniz önerilir.`,
      })
    }
  }

  return {
    toplam_akts: toplam,
    max_akts: maxAkts,
    kesinlestirilebilir: ihlaller.every((i) => i.seviye !== 'ENGEL'),
    ihlaller,
  }
}
