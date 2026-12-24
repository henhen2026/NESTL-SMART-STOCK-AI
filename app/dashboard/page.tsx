import type { Metadata } from 'next'
import Link from 'next/link'
import { DonutChart, ForecastChart, type DonutSegment } from '@/components/charts'
import { Icon, type IconName } from '@/components/icons'
import { DemoBanner, EmptyState, KpiCard, SeverityBadge, StatusBadge } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { getManageData, type ProjectStatus } from '@/lib/data/master'
import {
  formatDateShort,
  formatDecimal,
  formatNumber,
  formatPct,
  formatRupiahCompact,
} from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'
import type { InventoryStatus } from '@/lib/types'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.controlTower.metaTitle,
    description: t.controlTower.metaDesc,
  }
}

const KPI_ICONS: Record<string, IconName> = {
  accuracy: 'target',
  'fill-rate': 'truck',
  'inventory-value': 'package',
  risky: 'warning',
}

const STATUS_COLORS: Record<InventoryStatus, string> = {
  critical: '#c62b3c',
  low: '#d98a2b',
  healthy: '#1e6a51',
  overstock: '#2a5b8c',
}

const PROJECT_TONE: Record<ProjectStatus, string> = {
  planning: 'badge--neutral',
  active: 'badge--healthy',
  on_hold: 'badge--high',
  completed: 'badge--ink',
}

export default async function DashboardPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const c = t.controlTower
  const viewer = await requireViewer()
  const [data, manage] = await Promise.all([getDashboardData(viewer, locale), getManageData(viewer)])
  const mp = t.manage.projects

  const totalPositions = data.inventory.length
  const totalValue = data.inventory.reduce((sum, row) => sum + row.onHand * row.unitCost, 0)
  const riskyValue = data.inventory
    .filter((row) => row.status === 'critical' || row.status === 'low')
    .reduce((sum, row) => sum + row.onHand * row.unitCost, 0)
  const overstockValue = data.inventory
    .filter((row) => row.status === 'overstock')
    .reduce((sum, row) => sum + row.onHand * row.unitCost, 0)

  const donutSegments: DonutSegment[] = (['critical', 'low', 'healthy', 'overstock'] as InventoryStatus[]).map(
    (status) => ({
      key: status,
      label: t.labels.status[status],
      value: data.countByStatus[status],
      color: STATUS_COLORS[status],
    }),
  )

  const openAlerts = data.alerts.filter((alert) => alert.status === 'open')

  return (
    <>
      <DemoBanner isDemo={data.isDemo} />

      {totalPositions === 0 ? (
        <div className="card">
          <EmptyState icon="inventory" title={c.emptyTitle} description={c.emptyDesc}>
            <Link href="/dashboard/manage?tab=products" className="btn btn-primary btn-sm mt-8">
              <Icon name="plus" size={15} />
              {c.emptyAction}
            </Link>
          </EmptyState>
        </div>
      ) : (
        <div className="stack">
          {/* KPI */}
          <section className="grid grid-kpi" aria-label={c.kpiAria}>
            {data.kpis.map((kpi) => (
              <KpiCard key={kpi.id} kpi={kpi} icon={KPI_ICONS[kpi.id] ?? 'activity'} />
            ))}
          </section>

          {/* Proyeksi portofolio + komposisi status stok */}
          <section className="dash-row-main">
            <article className="card dash-chart-card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">{c.projectionTitle}</h2>
                  <p className="card-sub">{interpolate(c.projectionDesc, { skus: data.skuForecasts.length })}</p>
                </div>
                <span className="badge badge--neutral nowrap">{c.weekly}</span>
              </div>
              <div className="card-body">
                {data.portfolioSeries.length > 0 ? (
                  <ForecastChart
                    series={data.portfolioSeries}
                    height={306}
                    ariaLabel={c.chartAria}
                    locale={locale}
                  />
                ) : (
                  <EmptyState icon="forecast" title={c.noForecastTitle} description={c.noForecastDesc} />
                )}
                <p className="chart-tooltip-note">{c.chartNote}</p>
              </div>
            </article>

            <article className="card card-pad dash-donut-card">
              <div className="card-head" style={{ padding: 0 }}>
                <div>
                  <h2 className="card-title">{c.statusTitle}</h2>
                  <p className="card-sub">
                    {interpolate(c.statusSub, {
                      positions: totalPositions,
                      date: formatDateShort(data.snapshotDate, locale),
                    })}
                  </p>
                </div>
              </div>
              <div className="mt-16">
                <DonutChart
                  segments={donutSegments}
                  centerValue={formatNumber(totalPositions, locale)}
                  centerLabel={c.donutCenter}
                  title={c.statusTitle}
                />
              </div>
              <div className="kv-list mt-20">
                <div className="kv-row">
                  <span>{c.totalValue}</span>
                  <strong>{formatRupiahCompact(totalValue, locale)}</strong>
                </div>
                <div className="kv-row">
                  <span>{c.riskyValue}</span>
                  <strong style={{ color: 'var(--red-dark)' }}>{formatRupiahCompact(riskyValue, locale)}</strong>
                </div>
                <div className="kv-row">
                  <span>{c.overstockValue}</span>
                  <strong style={{ color: 'var(--amber)' }}>{formatRupiahCompact(overstockValue, locale)}</strong>
                </div>
              </div>
            </article>
          </section>

          {/* Antrean rekomendasi + alert terbaru & faktor pendorong */}
          <section className="dash-row-split">
            <article className="card dash-queue-card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">{c.queueTitle}</h2>
                  <p className="card-sub">{c.queueSub}</p>
                </div>
                <span className="badge badge--ink nowrap">
                  {interpolate(c.queueBadge, { count: data.recommendations.length })}
                </span>
              </div>
              {data.recommendations.length === 0 ? (
                <EmptyState icon="check" title={c.queueEmptyTitle} description={c.queueEmptyDesc} />
              ) : (
                <div className="action-list mt-16">
                  {data.recommendations.map((item, index) => {
                    const orderValue = item.suggestedOrder * item.unitCost
                    const hold = item.suggestedOrder <= 0
                    return (
                      <Link
                        href={`/dashboard/inventory?q=${encodeURIComponent(item.sku)}`}
                        className="action-item"
                        key={item.id}
                      >
                        <span className="action-rank">{index + 1}</span>
                        <div className="action-main">
                          <strong>{item.name}</strong>
                          <div className="action-meta">
                            <span className="cell-sku">{item.sku}</span>
                            <span>{item.locationName}</span>
                            <StatusBadge status={item.status} />
                          </div>
                          <p>{item.rationale}</p>
                        </div>
                        <div className="action-side">
                          <strong>
                            {hold ? c.holdOrder : `${formatNumber(item.suggestedOrder, locale)} ${t.planner.caseSmall}`}
                          </strong>
                          <span>
                            {hold
                              ? c.evalRedistribution
                              : `${formatRupiahCompact(orderValue, locale)}${
                                  item.orderByDate
                                    ? ` · ${interpolate(c.orderBy, { date: formatDateShort(item.orderByDate, locale) })}`
                                    : ''
                                }`}
                          </span>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
              <div className="table-footer">
                <span>{c.queueFoot}</span>
                <Link href="/dashboard/inventory" className="link-btn" style={{ fontSize: 12.5 }}>
                  {c.openInventory}
                </Link>
              </div>
            </article>

            <div className="dash-side-stack">
              <article className="card dash-alerts-card">
                <div className="card-head">
                  <div>
                    <h2 className="card-title">{c.alertsTitle}</h2>
                    <p className="card-sub">{c.alertsSub}</p>
                  </div>
                  <span className="badge badge--danger nowrap">
                    {interpolate(c.alertsBadge, { count: openAlerts.length })}
                  </span>
                </div>
                {openAlerts.length === 0 ? (
                  <EmptyState icon="check" title={c.alertsEmptyTitle} description={c.alertsEmptyDesc} />
                ) : (
                  <div className="dash-alert-list">
                    {openAlerts.slice(0, 4).map((alert) => (
                      <div key={alert.id} className="dash-alert-item">
                        <span
                          className={`dash-alert-icon${
                            alert.severity === 'critical' || alert.severity === 'high'
                              ? ' dash-alert-icon--urgent'
                              : ''
                          }`}
                        >
                          <Icon name="warning" size={15} />
                        </span>
                        <div className="dash-alert-main">
                          <strong>{alert.title}</strong>
                          <div className="action-meta">
                            <span>{alert.location}</span>
                            {alert.sku !== '—' ? <span className="cell-sku">{alert.sku}</span> : null}
                          </div>
                        </div>
                        <SeverityBadge severity={alert.severity} />
                      </div>
                    ))}
                  </div>
                )}
                <div className="table-footer">
                  <span>{c.alertsFoot}</span>
                  <Link href="/dashboard/alerts" className="link-btn" style={{ fontSize: 12.5 }}>
                    {c.openAlerts}
                  </Link>
                </div>
              </article>

              <article className="card card-pad dash-drivers-card">
                <div className="card-head" style={{ padding: 0 }}>
                  <div>
                    <h2 className="card-title">{c.driversTitle}</h2>
                    <p className="card-sub">{c.driversSub}</p>
                  </div>
                </div>
                {data.portfolioDrivers.length > 0 ? (
                  <div className="driver-list mt-16">
                    {data.portfolioDrivers.map((driver) => {
                      const negative = /^[−-]/.test(driver.impact.trim())
                      return (
                        <div className="driver-row" key={driver.factor}>
                          <span>{driver.factor}</span>
                          <span className={`driver-impact ${negative ? 'driver-impact--neg' : 'driver-impact--pos'}`}>
                            {driver.impact}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="card-sub mt-12">
                    {c.driversEmptyBefore} <span className="mono">drivers</span> {c.driversEmptyAfter}
                  </p>
                )}
              </article>
            </div>
          </section>

          {/* Akurasi model + proyek & inisiatif */}
          <section className="grid grid-1-1">
            <article className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">{c.modelTitle}</h2>
                  <p className="card-sub">{c.modelDesc}</p>
                </div>
              </div>
              <div className="card-body" style={{ paddingLeft: 0, paddingRight: 0 }}>
                {data.modelMetrics.length > 0 ? (
                  <div className="table-wrap">
                    <table className="data-table model-table">
                      <thead>
                        <tr>
                          <th>{c.colModel}</th>
                          <th className="num">{c.colWmape}</th>
                          <th className="num">{c.colBias}</th>
                          <th className="num">{c.colPinball}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.modelMetrics.map((metric, index) => (
                          <tr key={metric.model} className={index === data.modelMetrics.length - 1 ? 'is-selected' : undefined}>
                            <td>
                              <span className="cell-main">{metric.model}</span>
                              <span className="cell-sub">{metric.note}</span>
                            </td>
                            <td className="num">{formatPct(metric.wmape * 100, 1, locale)}</td>
                            <td className="num">
                              {metric.bias > 0 ? '+' : ''}
                              {formatDecimal(metric.bias, 1, locale)}%
                            </td>
                            <td className="num">{formatDecimal(metric.pinball * 100, 1, locale)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon="cpu" title={c.noModelTitle} description={c.noModelDesc} />
                )}
              </div>
            </article>

            <article className="card">
              <div className="card-head">
                <div>
                  <h2 className="card-title">{mp.title}</h2>
                  <p className="card-sub">{mp.sub}</p>
                </div>
              </div>
              {manage.projects.length === 0 ? (
                <EmptyState icon="layers" title={mp.empty} description={mp.sub}>
                  <Link href="/dashboard/manage?tab=projects" className="btn btn-primary btn-sm mt-8">
                    <Icon name="plus" size={15} />
                    {mp.addTitle}
                  </Link>
                </EmptyState>
              ) : (
                <div className="manage-list dash-project-list">
                  {manage.projects.slice(0, 6).map((project) => {
                    const timeline =
                      project.startDate || project.targetDate
                        ? interpolate(mp.dateRange, {
                            start: project.startDate ? formatDateShort(project.startDate, locale) : '—',
                            end: project.targetDate ? formatDateShort(project.targetDate, locale) : '—',
                          })
                        : mp.noDate
                    return (
                      <article key={project.id} className="manage-list-item">
                        <div className="manage-list-main">
                          <div className="row wrap">
                            <span className={`badge ${PROJECT_TONE[project.status]}`}>{mp.status[project.status]}</span>
                            <span className="mono">{project.code}</span>
                          </div>
                          <strong>{project.name}</strong>
                          {project.description ? <p>{project.description}</p> : null}
                          <span className="manage-list-meta">
                            {mp.colOwner}: {project.owner || mp.noOwner} · {mp.colTimeline}: {timeline}
                            {project.budget !== null ? ` · ${mp.colBudget}: ${formatRupiahCompact(project.budget, locale)}` : ''}
                          </span>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </article>
          </section>
        </div>
      )}
    </>
  )
}
