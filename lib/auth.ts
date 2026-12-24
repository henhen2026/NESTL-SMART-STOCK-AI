import { createHash, randomBytes } from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { DEMO_COOKIE, DEMO_VIEWER, ROLE_LABEL, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/lib/constants'
import { getSql } from '@/lib/db'
import { isDatabaseConfigured } from '@/lib/env'
import { verifyPassword } from '@/lib/password'
import type { Role, Viewer } from '@/lib/types'

const ROLES: Role[] = ['planner', 'manager', 'admin', 'viewer']

/** Hash tiruan (password acak) untuk menyamakan waktu respons saat email tidak ditemukan. */
const DUMMY_HASH =
  'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

type LiveUser = {
  id: string
  email: string
  full_name: string
  role: string
}

function toRole(value: unknown): Role {
  return typeof value === 'string' && (ROLES as string[]).includes(value) ? (value as Role) : 'viewer'
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'US'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function toViewer(user: LiveUser): Viewer {
  const email = user.email ?? ''
  const name = (user.full_name || '').trim() || email.split('@')[0] || 'Pengguna'
  return {
    id: user.id,
    email,
    name,
    role: toRole(user.role),
    mode: 'live',
    initials: initialsFrom(name),
  }
}

/**
 * Verifikasi kredensial pengguna mode live terhadap tabel app_users di Neon.
 * Mengembalikan null untuk email/password salah (pesan error generik di UI).
 */
export async function authenticateUser(email: string, password: string): Promise<Viewer | null> {
  if (!isDatabaseConfigured()) return null
  try {
    const sql = getSql()
    const rows = (await sql`
      select id, email, full_name, role, password_hash
      from public.app_users
      where lower(email) = ${email.trim().toLowerCase()} and is_active = true
      limit 1
    `) as unknown as Array<LiveUser & { password_hash: string }>

    const user = rows[0]
    if (!user) {
      // Tetap jalankan verifikasi tiruan agar waktu respons tidak membocorkan keberadaan email.
      await verifyPassword(password, DUMMY_HASH)
      return null
    }
    const valid = await verifyPassword(password, user.password_hash)
    if (!valid) return null
    // Hanya field yang dibutuhkan yang diteruskan ke Viewer (hash tidak ikut).
    return toViewer({ id: user.id, email: user.email, full_name: user.full_name, role: user.role })
  } catch {
    return null
  }
}

/** Membuat sesi login baru: token acak di cookie HttpOnly, hanya hash-nya yang disimpan di database. */
export async function createSession(userId: string): Promise<void> {
  const sql = getSql()
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000)
  await sql`
    insert into public.user_sessions (user_id, token_hash, expires_at)
    values (${userId}, ${hashToken(token)}, ${expiresAt.toISOString()})
  `
  // Bersihkan sesi kedaluwarsa milik pengguna ini (housekeeping ringan).
  await sql`delete from public.user_sessions where user_id = ${userId} and expires_at < now()`

  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
  cookieStore.delete(DEMO_COOKIE)
}

/** Menghapus sesi login saat ini dari database dan cookie. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (token && isDatabaseConfigured()) {
    try {
      const sql = getSql()
      await sql`delete from public.user_sessions where token_hash = ${hashToken(token)}`
    } catch {
      // Sesi lokal tetap dianggap selesai meski database tidak dapat dihubungi.
    }
  }
  cookieStore.delete(SESSION_COOKIE)
  cookieStore.delete(DEMO_COOKIE)
}

/**
 * Data Access Layer — satu-satunya sumber identitas untuk halaman & action.
 * - Cookie demo → viewer demo (hanya data sintetis, tidak pernah menyentuh database).
 * - Mode live → verifikasi token sesi di database lalu baca profil (role).
 * Di-cache per render pass dengan React cache().
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const cookieStore = await cookies()
  if (cookieStore.get(DEMO_COOKIE)?.value === '1') {
    return { ...DEMO_VIEWER, role: 'planner' }
  }
  if (!isDatabaseConfigured()) return null

  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  try {
    const sql = getSql()
    const rows = (await sql`
      select u.id, u.email, u.full_name, u.role
      from public.user_sessions s
      join public.app_users u on u.id = s.user_id
      where s.token_hash = ${hashToken(token)}
        and s.expires_at > now()
        and u.is_active = true
      limit 1
    `) as unknown as LiveUser[]
    const user = rows[0]
    return user ? toViewer(user) : null
  } catch {
    return null
  }
})

/** Wajib login. Redirect ke /login bila sesi tidak valid. */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) redirect('/login')
  return viewer
}

/** Wajib login sebagai administrator untuk mengakses Admin Console. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) redirect('/login?next=/admin')
  if (viewer.role !== 'admin') redirect('/dashboard')
  return viewer
}

export function canManageMaster(role: Role): boolean {
  return role === 'manager' || role === 'admin'
}

export function canManageOperations(role: Role): boolean {
  return role === 'manager' || role === 'admin' || role === 'planner'
}

export function roleLabel(role: Role): string {
  return ROLE_LABEL[role] ?? role
}
