'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import type { Locale } from '@/lib/i18n/config'
import { setLocaleAction } from '@/lib/i18n/actions'
import { useI18n } from '@/lib/i18n/provider'

const OPTIONS: Array<{ code: Locale; short: string; nameKey: 'langId' | 'langEn' }> = [
  { code: 'id', short: 'ID', nameKey: 'langId' },
  { code: 'en', short: 'EN', nameKey: 'langEn' },
]

/** Pemilih bahasa ID / EN. Menyimpan pilihan ke cookie lalu menyegarkan server components. */
export function LanguageSwitcher({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { locale, t } = useI18n()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function choose(next: Locale) {
    if (next === locale || pending) return
    startTransition(async () => {
      await setLocaleAction(next)
      router.refresh()
    })
  }

  return (
    <div className={`lang-switch lang-switch--${tone}`} role="group" aria-label={t.common.language}>
      {OPTIONS.map((option) => {
        const active = option.code === locale
        return (
          <button
            key={option.code}
            type="button"
            className={`lang-switch-btn${active ? ' is-active' : ''}`}
            aria-pressed={active}
            title={t.common[option.nameKey]}
            disabled={pending}
            onClick={() => choose(option.code)}
          >
            {option.short}
          </button>
        )
      })}
    </div>
  )
}
