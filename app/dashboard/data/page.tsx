import type { Metadata } from 'next'
import Link from 'next/link'
import { Fragment } from 'react'
import { Icon } from '@/components/icons'
import { DemoBanner, Notice, PageHeader } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { isDatabaseConfigured } from '@/lib/env'
import { formatDateLong } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'
import type { DataSourceStatus } from '@/lib/types'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.dataPage.metaTitle,
    description: t.dataPage.metaDesc,
  }
}

const SOURCE_TONE: Record<DataSourceStatus, string> = {
  connected: 'badge--healthy',
  pending: 'badge--high',
  degraded: 'badge--critical',
}

const SOURCE_ICON: Record<DataSourceStatus, 'check' | 'clock' | 'warning'> = {
  connected: 'check',
  pending: 'clock',
  degraded: 'warning',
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

export default async function DataPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const d = t.dataPage
  const viewer = await requireViewer()
  const data = await getDashboardData(viewer, locale)
  const configured = isDatabaseConfigured()
  const forecastCount = data.skuForecasts.length
  const historyWeeks = data.skuForecasts[0]?.series.filter((p) => p.actual !== null).length ?? 0

  return (
    <>
      <PageHeader
        eyebrow={d.eyebrow}
        title={d.title}
        description={d.description}
        actions={
          <Link href="/dashboard" className="btn btn-outline btn-sm">
            <Icon name="dashboard" size={15} />
            {d.back}
          </Link>
        }
      />

      <DemoBanner isDemo={data.isDemo} />

      <div className="stack">
        <section className="grid grid-1-1">
          {/* Status koneksi */}
          <article className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{d.connectionTitle}</h2>
                <p className="card-sub">
                  {d.modeActive}{' '}
                  <strong style={{ color: 'var(--ink)' }}>{data.isDemo ? d.modeDemo : d.modeLive}</strong>
                  {viewer.mode === 'demo' && configured ? d.demoConfiguredNote : ''}
                </p>
              </div>
            </div>

            <div className="check-list mt-16">
              <div className="check-row">
                <span className={`check-icon${configured ? '' : ' check-icon--warn'}`}>
                  <Icon name={configured ? 'check' : 'warning'} size={14} />
                </span>
                <div>
                  <strong>{d.credTitle}</strong>
                  <span>{configured ? d.credOk : d.credMissing}</span>
                </div>
              </div>
              <div className="check-row">
                <span className="check-icon">
                  <Icon name="check" size={14} />
                </span>
                <div>
                  <strong>{d.anonTitle}</strong>
                  <span>
                    {d.anonBefore} <span className="mono">NEXT_PUBLIC_*</span> {d.anonAfter}
                  </span>
                </div>
              </div>
              <div className="check-row">
                <span className="check-icon">
                  <Icon name="check" size={14} />
                </span>
                <div>
                  <strong>{d.authTitle}</strong>
                  <span>{data.isDemo ? d.authDemo : d.authLive}</span>
                </div>
              </div>
              <div className="check-row">
                <span className="check-icon">
                  <Icon name="shield" size={14} />
                </span>
                <div>
                  <strong>{d.rlsTitle}</strong>
                  <span>{renderParts(d.rlsParts)}</span>
                </div>
              </div>
            </div>

            <div className="kv-list mt-20">
              <div className="kv-row">
                <span>{d.statsPositions}</span>
                <strong>{interpolate(d.statsPositionsValue, { count: data.inventory.length })}</strong>
              </div>
              <div className="kv-row">
                <span>{d.statsSkus}</span>
                <strong>{interpolate(d.statsSkusValue, { count: forecastCount })}</strong>
              </div>
              <div className="kv-row">
                <span>{d.statsHistory}</span>
                <strong>{interpolate(d.statsHistoryValue, { count: historyWeeks })}</strong>
              </div>
              <div className="kv-row">
                <span>{d.statsAlerts}</span>
                <strong>{interpolate(d.statsAlertsValue, { count: data.alerts.length })}</strong>
              </div>
              <div className="kv-row">
                <span>{d.statsSnapshot}</span>
                <strong>{formatDateLong(data.snapshotDate, locale)}</strong>
              </div>
            </div>
          </article>

          {/* Langkah koneksi */}
          <article className="card card-pad">
            <div className="card-head" style={{ padding: 0 }}>
              <div>
                <h2 className="card-title">{d.connectTitle}</h2>
                <p className="card-sub">{d.connectSub}</p>
              </div>
            </div>

            <div className="check-list mt-16">
              {d.steps.map((step, index) => (
                <div className="check-row" key={step.title}>
                  <span className={`check-icon${configured ? '' : ' check-icon--off'}`}>{index + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <span>{renderParts(step.parts)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="code-block mt-16" style={{ marginTop: 16 }}>
              <span className="c">{d.codeComment}</span>
              {'\n'}
              <span className="k">DATABASE_URL</span>=postgresql://user:password@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require{'\n'}
              <span className="k">NEXT_PUBLIC_APP_NAME</span>=Nestlé Smart Stock AI{'\n'}
              <span className="k">NEXT_PUBLIC_APP_URL</span>=https://&lt;domain-vercel-anda&gt;
            </div>
          </article>
        </section>

        {/* Sumber data */}
        <section className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{d.sourcesTitle}</h2>
              <p className="card-sub">
                {interpolate(d.sourcesSub, { scope: data.isDemo ? d.scopeDemo : d.scopeLive })}
              </p>
            </div>
          </div>

          {data.dataSources.length === 0 ? (
            <p className="card-sub mt-16">{d.noSources}</p>
          ) : (
            <div className="source-grid mt-16">
              {data.dataSources.map((source) => (
                <div className="source-card" key={source.name}>
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <h3>{source.name}</h3>
                      <div className="source-kind">{source.kind}</div>
                    </div>
                    <span className={`badge ${SOURCE_TONE[source.status]}`}>
                      <Icon name={SOURCE_ICON[source.status]} size={12} />
                      {t.labels.sourceStatus[source.status]}
                    </span>
                  </div>
                  <p>{source.notes}</p>
                  <div className="source-meta">
                    <span>{interpolate(d.frequency, { value: source.freshnessSla || '—' })}</span>
                    <span>
                      {interpolate(d.lastSync, {
                        value: source.lastSyncedAt
                          ? formatDateLong(source.lastSyncedAt, locale)
                          : d.never,
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Catatan batas data */}
        <Notice tone="warn">
          <strong>{d.noticeTitle}</strong> {d.noticeBody}
        </Notice>
      </div>
    </>
  )
}
