import { intlLocale, type Locale } from '@/lib/i18n/config'

export function formatNumber(value: number, locale: Locale = 'id'): string {
  if (!Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 0 }).format(Math.round(value))
}

export function formatDecimal(value: number, digits = 1, locale: Locale = 'id'): string {
  if (!Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value)
}

const COMPACT_UNITS: Record<Locale, { trillion: string; billion: string; million: string; thousand: string }> = {
  id: { trillion: 'T', billion: 'M', million: 'jt', thousand: 'rb' },
  en: { trillion: 'T', billion: 'B', million: 'M', thousand: 'K' },
}

/** id: 1_250_000 → "1,3 jt"; en: "1.3M" */
export function formatCompact(value: number, locale: Locale = 'id'): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const units = COMPACT_UNITS[locale]
  if (abs >= 1_000_000_000_000) return `${formatDecimal(value / 1_000_000_000_000, 1, locale)} ${units.trillion}`
  if (abs >= 1_000_000_000) return `${formatDecimal(value / 1_000_000_000, 1, locale)} ${units.billion}`
  if (abs >= 1_000_000) return `${formatDecimal(value / 1_000_000, 1, locale)} ${units.million}`
  if (abs >= 1_000) return `${formatDecimal(value / 1_000, 1, locale)} ${units.thousand}`
  return formatNumber(value, locale)
}

export function formatRupiahCompact(value: number, locale: Locale = 'id'): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) < 1_000) return `Rp ${formatNumber(Math.round(value), locale)}`
  return `Rp ${formatCompact(value, locale)}`
}

export function formatPct(value: number, digits = 1, locale: Locale = 'id'): string {
  if (!Number.isFinite(value)) return '—'
  return `${formatDecimal(value, digits, locale)}%`
}

function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00Z` : iso)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Menerima ISO date (YYYY-MM-DD) atau ISO timestamp; ditampilkan dalam zona UTC agar deterministik. */
export function formatDateShort(iso: string | null | undefined, locale: Locale = 'id'): string {
  const date = toDate(iso)
  if (!date) return '—'
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}

export function formatDateLong(iso: string | null | undefined, locale: Locale = 'id'): string {
  const date = toDate(iso)
  if (!date) return '—'
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

/** Tanggal + jam lokal untuk tabel audit dan aktivitas. Menerima ISO timestamp. */
export function formatDateTime(iso: string | null | undefined, locale: Locale = 'id'): string {
  const date = toDate(iso)
  if (!date) return '—'
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatWeekLabel(iso: string, locale: Locale = 'id'): string {
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}
