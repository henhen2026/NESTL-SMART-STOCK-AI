import type { Metadata } from 'next'
import Link from 'next/link'
import { Icon, type IconName } from '@/components/icons'
import { EmptyState, KpiCard } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { getAdminOverview } from '@/lib/data/admin'
import { formatDateLong, formatDateTime, formatNumber } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'
import type { Kpi, Role } from '@/lib/types'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.admin.metaTitle,
    description: t.admin.metaDesc,
  }
}

const KPI_ICONS: Record<string, IconName> = {
  'admin-users': 'user',
  'admin-sessions': 'activity',
  'admin-catalog': 'package',
  'admin-alerts': 'alerts',
}

const ROLE_TONE: Record<Role, string> = {
  admin: 'badge--ink',
  manager: 'badge--ok',
  planner: 'badge--lime',
  viewer: 'badge--neutral',
}

const SOURCE_TONE: Record<string, string> = {
  connected: 'badge--ok',
  pending: 'badge--warn',
  degraded: 'badge--critical',
}

export default async function AdminOverviewPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const a = t.admin
  const o = a.overview
  const viewer = await requireAdmin()
  const overview = await getAdminOverview(viewer)
  const c = overview.counts
  const snapshotText = overview.snapshotDate ? formatDateLong(overview.snapshotDate, locale) : '—'
  const roleLabel = (role: Role) => t.labels.role[role] ?? role
  const entityLabels = a.audit.entities as Record<string, string>

  const kpis: Kpi[] = [
    {
      id: 'admin-users',
      label: o.kpiUsers,
      value: formatNumber(c.usersActive, locale),
      unit: '',
      delta: interpolate(o.kpiUsersDelta, { total: formatNumber(c.usersTotal, locale) }),
      trend: 'flat',
      positive: true,
      hint: o.kpiUsersHint,
    },
    {
      id: 'admin-sessions',
      label: o.kpiSessions,
      value: formatNumber(c.activeSessions, locale),
      unit: '',
      delta: o.kpiSessionsDelta,
      trend: 'flat',
      positive: true,
      hint: o.kpiSessionsHint,
    },
    {
      id: 'admin-catalog',
      label: o.kpiCatalog,
      value: `${formatNumber(c.products, locale)} / ${formatNumber(c.locations, locale)}`,
      unit: '',
      delta: interpolate(o.kpiCatalogDelta, {
        products: formatNumber(c.products, locale),
        locations: formatNumber(c.locations, locale),
      }),
      trend: 'flat',
      positive: true,
      hint: o.kpiCatalogHint,
    },
    {
      id: 'admin-alerts',
      label: o.kpiAlerts,
      value: formatNumber(c.alertsOpen, locale),
      unit: '',
      delta: interpolate(o.kpiAlertsDelta, { total: formatNumber(c.alertsTotal, locale) }),
      trend: 'flat',
      positive: c.alertsOpen === 0,
      hint: interpolate(o.kpiAlertsHint, { date: snapshotText }),
    },
  ]

  return (
    <div className="stack">
      <section className="grid grid-kpi" aria-label={o.quickTitle}>
        {kpis.map((kpi) => (
          <KpiCard key={kpi.id} kpi={kpi} icon={KPI_ICONS[kpi.id] ?? 'activity'} />
        ))}
      </section>

      <section className="dash-row-main">
        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">{o.usersTitle}</h2>
              <p className="card-sub">{o.usersSub}</p>
            </div>
            <Link href="/admin/users" className="link-btn" style={{ fontSize: 12.5 }}>
              {o.viewAllUsers}
            </Link>
          </div>
          {overview.users.length === 0 ? (
            <EmptyState icon="user" title={o.noUsers} />
          ) : (
            <div className="admin-list mt-12">
              {overview.users.slice(0, 6).map((user) => (
                <div className="admin-list-item" key={user.id}>
                  <span className="admin-list-icon">
                    <Icon name="user" size={15} />
                  </span>
                  <div className="admin-list-main">
                    <strong>
                      {user.name}
                      {user.id === viewer.id ? (
                        <span className="badge badge--lime" style={{ marginLeft: 6 }}>
                          {a.users.you}
                        </span>
                      ) : null}
                    </strong>
                    <span>{user.email}</span>
                  </div>
                  <div className="admin-list-side">
                    <span className={`badge ${ROLE_TONE[user.role]}`}>{roleLabel(user.role)}</span>
                    {!user.isActive ? (
                      <span className="badge badge--neutral" style={{ marginLeft: 4 }}>
                        {a.users.inactive}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">{o.auditTitle}</h2>
              <p className="card-sub">{o.auditSub}</p>
            </div>
            <Link href="/admin/audit" className="link-btn" style={{ fontSize: 12.5 }}>
              {o.viewAllAudit}
            </Link>
          </div>
          {overview.audit.length === 0 ? (
            <EmptyState icon="fileText" title={o.noAudit} />
          ) : (
            <div className="admin-list mt-12">
              {overview.audit.map((entry) => (
                <div className="admin-list-item" key={entry.id}>
                  <span className="admin-list-icon">
                    <Icon name="fileText" size={15} />
                  </span>
                  <div className="admin-list-main">
                    <strong>
                      {entry.actor || a.audit.systemActor} · {entry.action}{' '}
                      {entityLabels[entry.entity] ?? entry.entity}
                    </strong>
                    <span>{entry.metadata || entry.entityId || '—'}</span>
                  </div>
                  <div className="admin-list-side">{formatDateTime(entry.createdAt, locale)}</div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="dash-row-main">
        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{o.systemTitle}</h2>
              <p className="card-sub">{o.systemSub}</p>
            </div>
          </div>
          <div className="kv-list mt-16">
            <div className="kv-row">
              <span>{o.modeLabel}</span>
              <strong>
                <span className="badge badge--ok">
                  <span className="dot" />
                  {o.modeLive}
                </span>
              </strong>
            </div>
            <div className="kv-row">
              <span>{o.databaseLabel}</span>
              <strong>{o.configured}</strong>
            </div>
            <div className="kv-row">
              <span>{o.snapshotLabel}</span>
              <strong>{snapshotText}</strong>
            </div>
            <div className="kv-row">
              <span>{o.productsLabel}</span>
              <strong>{formatNumber(c.products, locale)}</strong>
            </div>
            <div className="kv-row">
              <span>{o.locationsLabel}</span>
              <strong>{formatNumber(c.locations, locale)}</strong>
            </div>
            <div className="kv-row">
              <span>{o.inventoryLabel}</span>
              <strong>{formatNumber(c.inventoryRows, locale)}</strong>
            </div>
            <div className="kv-row">
              <span>{o.alertsOpenLabel}</span>
              <strong>{formatNumber(c.alertsOpen, locale)}</strong>
            </div>
            <div className="kv-row">
              <span>{o.scenariosLabel}</span>
              <strong>{formatNumber(c.scenarios, locale)}</strong>
            </div>
            <div className="kv-row">
              <span>{o.projectsLabel}</span>
              <strong>{formatNumber(c.projects, locale)}</strong>
            </div>
            <div className="kv-row">
              <span>{o.sourcesLabel}</span>
              <strong>{formatNumber(overview.sources.length, locale)}</strong>
            </div>
          </div>
        </article>

        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{o.dataSourcesTitle}</h2>
              <p className="card-sub">{o.dataSourcesSub}</p>
            </div>
          </div>
          {overview.sources.length === 0 ? (
            <EmptyState icon="data" title={o.noSources} />
          ) : (
            <div className="admin-list mt-16">
              {overview.sources.map((source) => (
                <div className="admin-list-item" key={source.name}>
                  <span className="admin-list-icon">
                    <Icon name="data" size={15} />
                  </span>
                  <div className="admin-list-main">
                    <strong>{source.name}</strong>
                    <span>
                      {source.kind}
                      {source.freshnessSla ? ` · ${source.freshnessSla}` : ''}
                      {source.lastSyncedAt ? ` · ${formatDateTime(source.lastSyncedAt, locale)}` : ''}
                    </span>
                  </div>
                  <div className="admin-list-side">
                    <span className={`badge ${SOURCE_TONE[source.status] ?? 'badge--neutral'}`}>
                      {t.labels.sourceStatus[source.status as keyof typeof t.labels.sourceStatus] ?? source.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  )
}
