// Örnek (sentetik) veri yükleme betiği. Gerçek öğrenci verisi KULLANILMAZ (NFR-03).
// P3-07 görevinde ders kataloğu, dönemler ve takma adlı örnek öğrenciler eklenecek.
// Çalıştırma: npm run db:seed
import { prisma } from '../src/db.js'

async function main() {
  console.log('Seed: henüz örnek veri tanımlı değil (bkz. P3-07).')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
