'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { authenticateUser, createSession, destroySession } from '@/lib/auth'
import { DEMO_COOKIE } from '@/lib/constants'
import { isDatabaseConfigured } from '@/lib/env'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'

export type LoginState = { error?: string } | undefined

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Hanya izinkan tujuan internal (/dashboard atau /admin); string kosong bila tidak valid. */
function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== 'string') return ''
  const next = value.trim()
  if (next.startsWith('//') || next.includes('\\')) return ''
  if (next.startsWith('/dashboard') || next.startsWith('/admin')) return next
  return ''
}

/** Login email + password terhadap tabel app_users di Neon (hanya tersedia bila DATABASE_URL terisi). */
export async function loginAction(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const errors = t.auth.errors
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  const next = safeNext(formData.get('next'))

  if (!isDatabaseConfigured()) {
    return { error: errors.notConfigured }
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { error: errors.invalidEmail }
  }
  if (password.length < 6) {
    return { error: errors.shortPassword }
  }

  let destination = '/dashboard'
  try {
    const viewer = await authenticateUser(email, password)
    if (!viewer) {
      return { error: errors.invalidCredentials }
    }
    await createSession(viewer.id)
    destination = next || (viewer.role === 'admin' ? '/admin' : '/dashboard')
  } catch {
    return { error: errors.connection }
  }

  redirect(destination)
}

/** Masuk sebagai tamu demo: cookie HttpOnly 8 jam, selalu memakai data sintetis. */
export async function enterDemoAction(formData: FormData): Promise<void> {
  // Mode demo selalu untuk dashboard user (tamu demo bukan admin).
  const requested = safeNext(formData.get('next'))
  const next = requested.startsWith('/dashboard') ? requested : '/dashboard'
  const cookieStore = await cookies()
  cookieStore.set(DEMO_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  })
  redirect(next)
}

/** Keluar dari sesi demo maupun sesi login Neon. */
export async function logoutAction(): Promise<void> {
  await destroySession()
  redirect('/login')
}
