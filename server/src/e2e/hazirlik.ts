// Testlerden önce bir kez çalışır: şemayı kurar (veri tabanı yoksa oluşturur) ve örnek veriyi yükler.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { E2E_PAROLA, e2eVeriTabani } from './veriTabani.js'

export default function hazirla(): void {
  const secenekler = {
    cwd: path.resolve(import.meta.dirname, '../..'),
    env: { ...process.env, DATABASE_URL: e2eVeriTabani(), SEED_PAROLA: E2E_PAROLA },
    stdio: 'inherit' as const,
  }
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], secenekler)
  execFileSync('npx', ['prisma', 'db', 'seed'], secenekler)
}
