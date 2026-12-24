import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Brand } from '@/components/brand'
import { ForecastChart } from '@/components/charts'
import { Icon } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { getViewer } from '@/lib/auth'
import { buildLandingPreviewSeries } from '@/lib/demo-data'
import { isDatabaseConfigured } from '@/lib/env'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { LoginForm } from './login-form'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.auth.metaTitle,
    description: t.auth.metaDesc,
  }
}

/** Hanya izinkan tujuan internal (/dashboard atau /admin); string kosong bila tidak valid. */
function safeNext(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) return ''
  const next = raw.trim()
  if (next.startsWith('//') || next.includes('\\')) return ''
  if (next.startsWith('/dashboard') || next.startsWith('/admin')) return next
  return ''
}

/** Tujuan default setelah login: admin ke Admin Console, peran lain ke dashboard user. */
function destinationFor(role: string, requested: string): string {
  if (requested) return requested
  return role === 'admin' ? '/admin' : '/dashboard'
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const next = safeNext(params.next)
  const viewer = await getViewer()
  if (viewer) redirect(destinationFor(viewer.role, next))

  const locale = await getLocale()
  const t = getDictionary(locale)
  const a = t.auth
  const configured = isDatabaseConfigured()
  const previewSeries = buildLandingPreviewSeries(locale)

  return (
    <div className="auth-page">
      <aside className="auth-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Brand href="/" light />
          <LanguageSwitcher tone="dark" />
        </div>

        <div className="auth-panel-copy">
          <span className="eyebrow eyebrow--light">{a.panelEyebrow}</span>
          <h1 style={{ marginTop: 18 }}>
            {a.panelTitleBefore}
            <em>{a.panelTitleEm}</em>
            {a.panelTitleAfter}
          </h1>
          <p>{a.panelLead}</p>
          <ul className="auth-points">
            {a.points.map((point) => (
              <li key={point}>
                <Icon name="check" size={17} />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="auth-preview" style={{ marginTop: 30 }}>
            <div className="auth-preview-head">
              <span>{a.previewTitle}</span>
              <span className="badge badge--lime">{a.previewBadge}</span>
            </div>
            <ForecastChart
              series={previewSeries}
              height={210}
              showPromo
              showLegend
              ariaLabel={a.previewAria}
              locale={locale}
            />
          </div>
        </div>

        <p className="auth-panel-foot">{a.panelFoot}</p>
      </aside>

      <main className="auth-form-wrap">
        <div className="auth-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 30 }}>
            <Link href="/" className="auth-back" style={{ marginBottom: 0 }}>
              <Icon name="arrowRight" size={14} style={{ transform: 'rotate(180deg)' }} />
              {a.back}
            </Link>
            <LanguageSwitcher />
          </div>

          <h2>{a.title}</h2>
          <p className="auth-sub">{configured ? a.subtitleLive : a.subtitleDemo}</p>

          <LoginForm configured={configured} next={next} />
        </div>
      </main>
    </div>
  )
}
