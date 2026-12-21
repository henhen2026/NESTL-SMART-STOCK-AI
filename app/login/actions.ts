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

/** Hanya izinkan tujuan internal di dalam /dashboard (cegah open redirect). */
function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== 'string') return '/dashboard'
  const next = value.trim()
  if (!next.startsWith('/dashboard') || next.startsWith('//') || next.includes('\\')) return '/dashboard'
  return next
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

  try {
    const viewer = await authenticateUser(email, password)
    if (!viewer) {
      return { error: errors.invalidCredentials }
    }
    await createSession(viewer.id)
  } catch {
    return { error: errors.connection }
  }

  redirect(next)
}

/** Masuk sebagai tamu demo: cookie HttpOnly 8 jam, selalu memakai data sintetis. */
export async function enterDemoAction(formData: FormData): Promise<void> {
  const next = safeNext(formData.get('next'))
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
