// P3-20 (#41): repodaki dosyaların güvenlik ve gizlilik denetimi. Her PR'da CI'da çalışır.
// Git geçmişinin tamamı docs/test/guvenlik-gizlilik.md içindeki komutla ayrıca taranır.
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const kok = path.resolve(import.meta.dirname, '../../..')
const oku = (dosya: string) => readFileSync(path.join(kok, dosya), 'utf8')
const dosyalar = execFileSync('git', ['ls-files', '-z'], { cwd: kok, encoding: 'utf8' })
  .split('\0')
  .filter((d) => d !== '' && existsSync(path.join(kok, d)))

const SIR_KALIPLARI = [
  /AIza[0-9A-Za-z_-]{30,}/, // Google API anahtarı
  /\bAQ\.[A-Za-z0-9_-]{30,}/, // Google (yeni biçim)
  /\bsk-[A-Za-z0-9_-]{20,}/, // OpenAI / Anthropic
  /\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/,
  /\bAKIA[0-9A-Z]{16}\b/, // AWS
  /-----BEGIN [A-Z ]*PRIVATE KEY/,
]

describe('gizli anahtarlar (NFR-02, AC-08)', () => {
  it('kalıplar gerçek bir anahtar biçimini yakalar', () => {
    // Birleştirilerek yazılır; tek parça olsaydı aşağıdaki tarama bu dosyayı bulurdu.
    const ornekler = ['AIza' + 'x'.repeat(35), 'sk-' + 'a'.repeat(30), 'ghp_' + 'b'.repeat(36)]
    for (const o of ornekler) expect(SIR_KALIPLARI.some((k) => k.test(o)), o).toBe(true)
  })

  it('izlenen hiçbir dosyada anahtar yoktur', () => {
    expect(dosyalar.length).toBeGreaterThan(50)
    const bulunan = dosyalar.filter((d) => SIR_KALIPLARI.some((k) => k.test(oku(d))))
    expect(bulunan).toEqual([])
  })

  it('.env izlenmez, .env.example gizli değer içermez', () => {
    expect(dosyalar.filter((d) => /(^|\/)\.env(\.|$)/.test(d))).toEqual(['server/.env.example'])
    const ornek = oku('server/.env.example')
    for (const ad of ['AI_API_KEY', 'OTURUM_ANAHTARI', 'SEED_PAROLA'])
      expect(ornek, ad).toMatch(new RegExp(`^${ad}=\\s*$`, 'm'))
  })

  it('istemci kodu AI sağlayıcısını veya anahtarını tanımaz', () => {
    const istemci = dosyalar.filter((d) => d.startsWith('client/') && /\.(ts|vue|html)$/.test(d))
    expect(istemci.length).toBeGreaterThan(5)
    expect(istemci.filter((d) => /API_KEY|generativelanguage|x-goog/i.test(oku(d)))).toEqual([])
  })
})

describe('kişisel veri (NFR-03, FR-01.3)', () => {
  it('veri tabanı şemasında kişisel veri kolonu yoktur', () => {
    const kolonlar = oku('server/prisma/schema.prisma')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => !s.startsWith('//'))
      .map((s) => s.split(/\s/)[0]!)
    expect(kolonlar).toContain('takma_ad')
    expect(kolonlar.filter((k) => /soyad|gercek_ad|tc_|kimlik|e_?posta|e_?mail|telefon|adres/i.test(k))).toEqual([])
  })

  it('örnek veri yalnızca takma ad kullanır; e-posta veya telefon içermez', () => {
    const veri = dosyalar.filter((d) => d.startsWith('docs/analiz/veri/'))
    expect(veri).toHaveLength(4)
    for (const d of veri) expect(oku(d), d).not.toMatch(/[\w.+-]+@[\w-]+\.\w+|\d(?:[ .-]?\d){9,}/)
    const { ogrenciler, danismanlar } = JSON.parse(oku('docs/analiz/veri/ogrenciler.json'))
    for (const o of ogrenciler) expect(o.takma_ad).toMatch(/^ogr_[a-z]+$/)
    for (const o of danismanlar) expect(o.takma_ad).toMatch(/^dan_[a-z]+$/)
  })
})
