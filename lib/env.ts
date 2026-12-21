
/**
 * Validasi environment variables.
 * - DATABASE_URL hanya dibaca di server (tidak pernah diberi prefix NEXT_PUBLIC_).
 * - Nilai NEXT_PUBLIC_* di-inline oleh Next.js saat build, jadi selalu akses
 *   sebagai properti literal (bukan dynamic key).
 */

function readRaw(value: string | undefined): string {
  return (value ?? '').trim()
}

export const databaseUrl = readRaw(process.env.DATABASE_URL)

function isValidPostgresUrl(value: string): boolean {
  if (!value) return false
  try {
    const url = new URL(value)
    return (url.protocol === 'postgres:' || url.protocol === 'postgresql:') && Boolean(url.hostname)
  } catch {
    return false
  }
}

/**
 * True hanya jika DATABASE_URL terlihat seperti connection string Postgres yang valid.
 * Jika false, aplikasi berjalan dalam demo mode (data sintetis, tanpa database).
 */
export function isDatabaseConfigured(): boolean {
  return isValidPostgresUrl(databaseUrl)
}

export const appName = readRaw(process.env.NEXT_PUBLIC_APP_NAME) || 'Nestlé Smart Stock AI'
export const appUrl = readRaw(process.env.NEXT_PUBLIC_APP_URL) || 'http://localhost:3000'
