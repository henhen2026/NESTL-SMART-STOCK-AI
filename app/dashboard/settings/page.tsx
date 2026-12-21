import type { Metadata } from 'next'
import Link from 'next/link'
import { Fragment } from 'react'
import { logoutAction } from '@/app/login/actions'
import { Icon } from '@/components/icons'
import { DemoBanner, PageHeader } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { isDatabaseConfigured } from '@/lib/env'
import { formatDateLong } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.settings.metaTitle,
    description: t.settings.metaDesc,
  }
}

function renderParts(parts: string[]) {
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="mono">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  )
}

export default async function SettingsPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const s = t.settings
  const viewer = await requireViewer()
  const data = await getDashboardData(viewer, locale)
  const configured = isDatabaseConfigured()
  const roleText = t.labels.role[viewer.role] ?? viewer.role

  return (
    <>
      <PageHeader eyebrow={s.eyebrow} title={s.title} description={s.description} />

      <DemoBanner isDemo={data.isDemo} />

      <div className="stack">
        <section className="grid grid-1-1">
          <article className="card card-pad">
            <div className="profile-card">
              <span className="avatar avatar--lg">{viewer.initials}</span>
              <div>
                <h2>{viewer.name}</h2>
                <p>{viewer.email}</p>
                <div className="row wrap mt-8">
                  <span className="badge badge--ink">{roleText}</span>
                  <span className={`badge ${data.isDemo ? 'badge--lime' : 'badge--ok'}`}>
                    <span className="dot" />
                    {data.isDemo ? s.demoSession : s.liveSession}
                  </span>
                </div>
              </div>
            </div>

            <div className="kv-list mt-20">
              <div className="kv-row">
                <span>{s.userId}</span>
                <strong className="mono" style={{ fontSize: 12 }}>{viewer.id}</strong>
              </div>
              <div className="kv-row">
                <span>{s.role}</span>
                <strong>{roleText}</strong>
              </div>
              <div className="kv-row">
                <span>{s.dataMode}</span>
                <strong>{data.isDemo ? s.dataModeDemo : s.dataModeLive}</strong>
              </div>
              <div className="kv-row">
                <span>{s.snapshot}</span>
                <strong>{formatDateLong(data.snapshotDate, locale)}</strong>
              </div>
            </div>

            <form action={logoutAction} className="mt-20">
              <button type="submit" className="btn btn-primary">
                <Icon name="logout" size={16} />
                {s.logout}
              </button>
            </form>
          </article>

          <article className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{s.securityTitle}</h2>
                <p className="card-sub">{s.securitySub}</p>
              </div>
            </div>

            <div className="check-list mt-16">
              <div className="check-row">
                <span className="check-icon">
                  <Icon name="shield" size={14} />
                </span>
                <div>
                  <strong>{s.demoCookieTitle}</strong>
                  <span>{renderParts(s.demoCookieParts)}</span>
                </div>
              </div>
              <div className="check-row">
                <span className="check-icon">
                  <Icon name="lock" size={14} />
                </span>
                <div>
                  <strong>{s.authzTitle}</strong>
                  <span>{s.authzBody}</span>
                </div>
              </div>
              <div className="check-row">
                <span className="check-icon">
                  <Icon name="check" size={14} />
                </span>
                <div>
                  <strong>{s.secretsTitle}</strong>
                  <span>{renderParts(s.secretsParts)}</span>
                </div>
              </div>
              <div className="check-row">
                <span className={`check-icon${configured ? '' : ' check-icon--off'}`}>
                  <Icon name={configured ? 'check' : 'info'} size={14} />
                </span>
                <div>
                  <strong>{s.neonTitle}</strong>
                  <span>{configured ? s.neonConfigured : s.neonMissing}</span>
                </div>
              </div>
            </div>

            <div className="row wrap mt-20">
              <Link href="/dashboard/data" className="btn btn-outline btn-sm">
                <Icon name="data" size={15} />
                {s.dataLink}
              </Link>
              <Link href="/" className="btn btn-ghost btn-sm">
                <Icon name="arrowUpRight" size={15} />
                {s.homeLink}
              </Link>
            </div>
          </article>
        </section>
      </div>
    </>
  )
}
