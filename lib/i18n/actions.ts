'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { LOCALE_COOKIE, normalizeLocale, type Locale } from '@/lib/i18n/config'

/** Menyimpan pilihan bahasa pengguna di cookie dan menyegarkan seluruh tampilan. */
export async function setLocaleAction(locale: Locale): Promise<void> {
  const next = normalizeLocale(locale)
  const cookieStore = await cookies()
  cookieStore.set(LOCALE_COOKIE, next, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
  revalidatePath('/', 'layout')
}
