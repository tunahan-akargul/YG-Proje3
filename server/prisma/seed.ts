// Örnek (sentetik) veri yükleme betiği. Gerçek öğrenci verisi KULLANILMAZ (NFR-03).
// Kaynak: docs/analiz/veri/*.json — eşleme kuralları docs/tasarim/er-diyagrami.md §9.
// Veri koda kopyalanmaz: JSON dosyaları tek kaynaktır, seed yalnızca okur.
// Çalıştırma: npm run db:seed  (tekrar çalıştırılabilir / idempotent)
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../src/db.js'

// JSON import edilmez (tsconfig rootDir = server); node:fs ile repo kökündeki docs/ okunur.
const VERI_DIZINI = resolve(import.meta.dirname, '../../docs/analiz/veri')

function jsonOku(dosya: string): unknown {
  return JSON.parse(readFileSync(resolve(VERI_DIZINI, dosya), 'utf-8'))
}

// ───────────── Dışarıdan gelen veri zod ile doğrulanır (CONTRIBUTING) ─────────────
// Enum değerleri ER §3 ile aynıdır; geçersiz bir değer DB'ye gitmeden burada yakalanır.
const saat = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:MM biçimi bekleniyor')
const harfNotu = z.enum(['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF'])
const donemTipi = z.enum(['GUZ', 'BAHAR'])

const donemlerSema = z.array(z.object({ kod: z.string(), yil: z.number().int(), ad: donemTipi }))

const katalogSema = z.object({
  dersler: z.array(
    z.object({
      kod: z.string().regex(/^[A-Z]{3}[0-9]{3}$/),
      ad: z.string().max(100),
      akts: z.number().int().min(1).max(15),
      sinif: z.number().int().min(1).max(4),
      acilma_donemi: z.enum(['GUZ', 'BAHAR', 'HER_IKISI']),
      tur: z.enum(['ZORUNLU', 'SECMELI']),
      min_tamamlanan_akts: z.number().int().positive().optional(),
      etiketler: z.array(z.string()),
      onkosullar: z.array(z.string()),
      ders_saatleri: z.array(
        z.object({
          gun: z.enum(['PZT', 'SAL', 'CAR', 'PER', 'CUM', 'CMT', 'PAZ']),
          baslangic: saat,
          bitis: saat,
        }),
      ),
    }),
  ),
})

const ogrencilerSema = z.object({
  danismanlar: z.array(z.object({ id: z.string(), takma_ad: z.string().max(50) })),
  // _beklenen_hesaplar bilinçli olarak şemada yok: yalnızca test beklentisidir, seed edilmez.
  ogrenciler: z.array(
    z.object({
      id: z.string(),
      takma_ad: z.string().max(50),
      sinif: z.number().int().min(1).max(4),
      hedef: z.string().min(10).max(500),
      ilgi_alanlari: z.array(z.string()),
      danisman_id: z.string(),
      kayitlar: z.array(
        z.object({
          ders_kodu: z.string(),
          donem: z.string(),
          harf_notu: harfNotu,
        }),
      ),
    }),
  ),
})

// "HH:MM" -> @db.Time değeri. Tarih kısmı önemsizdir; UTC verilir ki saat kayması olmasın.
const saatDegeri = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`)

// Bir eşlemede anahtar yoksa sessizce geçmek yerine anlamlı hata verir.
function bul<T>(harita: Map<string, T>, anahtar: string, ne: string): T {
  const deger = harita.get(anahtar)
  if (deger === undefined) throw new Error(`Seed verisi tutarsız: ${ne} bulunamadı -> ${anahtar}`)
  return deger
}

// Tanımlıysa en az 12 karakter: zayıf parola ile sentetik de olsa hesap oluşturulmasın.
const parolaSemasi = z.string().min(12, 'SEED_PAROLA en az 12 karakter olmalıdır.')

function parolaBelirle(): string {
  const env = process.env['SEED_PAROLA']
  if (env) {
    const sonuc = parolaSemasi.safeParse(env)
    if (!sonuc.success) throw new Error(sonuc.error.issues[0]?.message ?? 'SEED_PAROLA geçersiz.')
    return env
  }
  // Repoya parola yazılmaz (NFR-02): boşsa rastgele üretilir ve yalnızca bir kez konsola basılır.
  const uretilen = randomBytes(12).toString('base64url')
  // stderr'e yazılır: stdout CI günlüklerine/boru hatlarına kolay taşınır, parola orada kalmasın.
  console.error(
    `SEED_PAROLA tanımsız; rastgele parola üretildi (bir daha gösterilmeyecek): ${uretilen}`,
  )
  return uretilen
}

async function main() {
  const donemler = donemlerSema.parse(jsonOku('donemler.json'))
  const { dersler } = katalogSema.parse(jsonOku('ders_katalogu.json'))
  const { danismanlar, ogrenciler } = ogrencilerSema.parse(jsonOku('ogrenciler.json'))

  // bcrypt (NFR-11). Maliyet 10: yerel/CI seed'i için yeterli ve hızlı.
  // Tüm sentetik hesaplar aynı parolayı paylaşır; hash'i bir kez hesaplamak yeterlidir.
  const parolaHash = await bcrypt.hash(parolaBelirle(), 10)

  // Hepsi tek transaction: yarıda hata olursa veritabanı yarım veriyle kalmaz.
  await prisma.$transaction(
    async (tx) => {
      // 1) Dönemler — `sira` dosyadaki kronolojik sıradan (1..N) atanır (ER §9).
      const donemId = new Map<string, number>()
      for (const [i, d] of donemler.entries()) {
        const kayit = await tx.donem.upsert({
          where: { kod: d.kod },
          update: { yil: d.yil, tip: d.ad, sira: i + 1 },
          create: { kod: d.kod, yil: d.yil, tip: d.ad, sira: i + 1 },
        })
        donemId.set(d.kod, kayit.id)
      }

      // 2) Dersler (eksik min_tamamlanan_akts -> null)
      const dersId = new Map<string, number>()
      for (const d of dersler) {
        const alanlar = {
          ad: d.ad,
          akts: d.akts,
          sinif: d.sinif,
          acilma_donemi: d.acilma_donemi,
          tur: d.tur,
          min_tamamlanan_akts: d.min_tamamlanan_akts ?? null,
          etiketler: d.etiketler,
        }
        const kayit = await tx.ders.upsert({
          where: { kod: d.kod },
          update: alanlar,
          create: { kod: d.kod, ...alanlar },
        })
        dersId.set(d.kod, kayit.id)
      }

      // 3) Ön koşullar (PK = ders_id + onkosul_ders_id) ve ders saatleri.
      // Ön koşullar tüm dersler eklendikten SONRA yazılır: FK'nın hedefi hazır olsun.
      for (const d of dersler) {
        const id = bul(dersId, d.kod, 'ders')
        for (const onkosulKod of d.onkosullar) {
          const onkosul_ders_id = bul(dersId, onkosulKod, 'ön koşul dersi')
          await tx.dersOnkosul.upsert({
            where: {
              ders_id_onkosul_ders_id: { ders_id: id, onkosul_ders_id },
            },
            update: {},
            create: { ders_id: id, onkosul_ders_id },
          })
        }
        // JSON'dan çıkarılmış ön koşul satırları silinir (seed JSON ile senkron kalır).
        await tx.dersOnkosul.deleteMany({
          where: {
            ders_id: id,
            onkosul_ders_id: { notIn: d.onkosullar.map((k) => bul(dersId, k, 'ön koşul dersi')) },
          },
        })
        // DersSaati'nin doğal anahtarı yok: dersin saatleri silinip yeniden yazılır (idempotent).
        await tx.dersSaati.deleteMany({ where: { ders_id: id } })
        await tx.dersSaati.createMany({
          data: d.ders_saatleri.map((s) => ({
            ders_id: id,
            gun: s.gun,
            baslangic: saatDegeri(s.baslangic),
            bitis: saatDegeri(s.bitis),
          })),
        })
      }

      // 4) Danışmanlar: Kullanici (kullanici_adi = takma_ad) + Danisman profili
      const danismanId = new Map<string, number>() // sentetik DAN-xxx -> Danisman.id
      for (const dan of danismanlar) {
        const kullanici = await tx.kullanici.upsert({
          where: { kullanici_adi: dan.takma_ad },
          // Mevcut hesabın parolası/rolü yeniden seed'de EZİLMEZ; yalnızca ilk oluşturmada atanır.
          update: {},
          create: {
            kullanici_adi: dan.takma_ad,
            parola_hash: parolaHash,
            rol: 'DANISMAN',
          },
        })
        const profil = await tx.danisman.upsert({
          where: { kullanici_id: kullanici.id },
          update: { takma_ad: dan.takma_ad },
          create: { kullanici_id: kullanici.id, takma_ad: dan.takma_ad },
        })
        danismanId.set(dan.id, profil.id)
      }

      // 5) Öğrenciler + ders kayıtları. Sentetik OGR-xxx / DAN-xxx kimlikleri DB'ye yazılmaz (ER §9).
      for (const ogr of ogrenciler) {
        const kullanici = await tx.kullanici.upsert({
          where: { kullanici_adi: ogr.takma_ad },
          // Mevcut hesabın parolası/rolü yeniden seed'de EZİLMEZ; yalnızca ilk oluşturmada atanır.
          update: {},
          create: {
            kullanici_adi: ogr.takma_ad,
            parola_hash: parolaHash,
            rol: 'OGRENCI',
          },
        })
        const alanlar = {
          danisman_id: bul(danismanId, ogr.danisman_id, 'danışman'),
          takma_ad: ogr.takma_ad,
          sinif: ogr.sinif,
          hedef: ogr.hedef,
          ilgi_alanlari: ogr.ilgi_alanlari,
        }
        const profil = await tx.ogrenci.upsert({
          where: { kullanici_id: kullanici.id },
          update: alanlar,
          create: { kullanici_id: kullanici.id, ...alanlar },
        })

        // JSON'da olmayan (ders, dönem) kayıtları sil. Yalnızca DersKaydi'na dokunulur;
        // kullanıcının oluşturduğu plan/önerilere dokunulmaz.
        const korunacak = ogr.kayitlar.map((k) => ({
          ders_id: bul(dersId, k.ders_kodu, 'ders'),
          donem_id: bul(donemId, k.donem, 'dönem'),
        }))
        await tx.dersKaydi.deleteMany({
          where: {
            ogrenci_id: profil.id,
            NOT: korunacak.length > 0 ? { OR: korunacak } : undefined,
          },
        })

        for (const k of ogr.kayitlar) {
          const anahtar = {
            ogrenci_id: profil.id,
            ders_id: bul(dersId, k.ders_kodu, 'ders'),
            donem_id: bul(donemId, k.donem, 'dönem'),
          }
          await tx.dersKaydi.upsert({
            where: { ogrenci_id_ders_id_donem_id: anahtar },
            update: { harf_notu: k.harf_notu },
            create: { ...anahtar, harf_notu: k.harf_notu },
          })
        }
      }
    },
    // Küçük veri kümesi ama upsert sayısı fazla; varsayılan 5 sn yavaş makinede yetmeyebilir.
    { timeout: 60_000 },
  )

  const [nDonem, nDers, nDanisman, nOgrenci, nKayit] = await Promise.all([
    prisma.donem.count(),
    prisma.ders.count(),
    prisma.danisman.count(),
    prisma.ogrenci.count(),
    prisma.dersKaydi.count(),
  ])
  console.log(
    `Seed tamam: ${nDonem} dönem, ${nDers} ders, ${nDanisman} danışman, ${nOgrenci} öğrenci, ${nKayit} ders kaydı.`,
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
