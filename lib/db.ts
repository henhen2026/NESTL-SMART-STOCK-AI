import { neon } from '@neondatabase/serverless'
import { databaseUrl, isDatabaseConfigured } from '@/lib/env'

/**
 * Klien SQL Neon (HTTP, tanpa koneksi TCP persisten — cocok untuk serverless/Vercel).
 * HANYA boleh dipakai di Server Component, Server Action, atau Route Handler.
 * Jangan pernah mengimpor file ini dari komponen client.
 */
export function getSql() {
  if (!isDatabaseConfigured()) {
    throw new Error('Database Neon belum dikonfigurasi (DATABASE_URL kosong). Aplikasi berjalan dalam demo mode.')
  }
  return neon(databaseUrl)
}
