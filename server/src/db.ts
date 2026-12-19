import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/prisma/client.js'

const connectionString = process.env['DATABASE_URL']
if (!connectionString) {
  throw new Error('DATABASE_URL tanımlı değil. server/.env.example dosyasını .env olarak kopyalayın.')
}

// Uygulama genelinde tek bir Prisma istemcisi kullanılır.
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
