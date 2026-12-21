export const LOCALES = ['id', 'en'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'id'

/** Nama cookie preferensi bahasa (bukan cookie rahasia). */
export const LOCALE_COOKIE = 'ssai_lang'

export function normalizeLocale(value: unknown): Locale {
  return value === 'en' ? 'en' : 'id'
}

export function isLocale(value: unknown): value is Locale {
  return value === 'id' || value === 'en'
}

/** Kode locale untuk Intl.NumberFormat / Intl.DateTimeFormat. */
export function intlLocale(locale: Locale): string {
  return locale === 'en' ? 'en-US' : 'id-ID'
}
