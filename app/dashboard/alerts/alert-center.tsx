'use client'

import { useMemo, useState } from 'react'
import { Icon } from '@/components/icons'
import { SeverityBadge } from '@/components/ui'
import { formatDateLong } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import type { AlertItem, AlertSeverity, AlertStatus } from '@/lib/types'

type SeverityFilter = 'all' | AlertSeverity

const SEVERITIES: SeverityFilter[] = ['all', 'critical', 'high', 'medium', 'low']

const STATUS_TONE: Record<AlertStatus, string> = {
  open: 'badge--ink',
  acknowledged: 'badge--medium',
  resolved: 'badge--healthy',
  dismissed: 'badge--low',
}

export function AlertCenter({ alerts }: { alerts: AlertItem[] }) {
  const { locale, t } = useI18n()
  const a = t.alerts
  const [severity, setSeverity] = useState<SeverityFilter>('all')
  const [type, setType] = useState('all')

  const severityCounts = useMemo(() => {
    const counts: Record<SeverityFilter, number> = { all: alerts.length, critical: 0, high: 0, medium: 0, low: 0 }
    for (const alert of alerts) counts[alert.severity] += 1
    return counts
  }, [alerts])

  const types = useMemo(() => {
    const counts = new Map<string, number>()
    for (const alert of alerts) counts.set(alert.type, (counts.get(alert.type) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [alerts])

  const filtered = useMemo(() => {
    return alerts.filter((alert) => {
      if (severity !== 'all' && alert.severity !== severity) return false
      if (type !== 'all' && alert.type !== type) return false
      return true
    })
  }, [alerts, severity, type])

  const isFiltering = severity !== 'all' || type !== 'all'

  function typeLabel(key: string): string {
    return t.labels.alertType[key as keyof typeof t.labels.alertType] ?? key
  }

  return (
    <>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="table-toolbar" style={{ borderBottom: 0 }}>
          <div className="filter-chips" role="group" aria-label={a.severityFilterAria}>
            {SEVERITIES.map((key) => (
              <button
                key={key}
                type="button"
                className={`filter-chip${severity === key ? ' active' : ''}`}
                aria-pressed={severity === key}
                onClick={() => setSeverity(key)}
              >
                {key === 'all' ? a.allSeverities : t.labels.severity[key]}
                <span className="count">{severityCounts[key]}</span>
              </button>
            ))}
          </div>

          <label htmlFor="alert-type" className="sr-only">
            {a.typeFilterSr}
          </label>
          <select
            id="alert-type"
            className="select-input"
            style={{ marginLeft: 'auto' }}
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="all">{a.allTypes}</option>
            {types.map(([key, count]) => (
              <option key={key} value={key}>
                {typeLabel(key)} ({count})
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="check" size={22} />
            </span>
            <h3>{isFiltering ? a.emptyFilteredTitle : a.emptyTitleShort}</h3>
            <p>{isFiltering ? a.emptyFilteredDesc : a.emptyDescShort}</p>
            {isFiltering ? (
              <button
                type="button"
                className="btn btn-outline btn-sm mt-8"
                onClick={() => {
                  setSeverity('all')
                  setType('all')
                }}
              >
                {a.resetFilter}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="alert-list">
          {filtered.map((alert) => (
            <article key={alert.id} className={`alert-card alert-card--${alert.severity}`}>
              <div className="alert-head">
                <SeverityBadge severity={alert.severity} />
                <span className="badge badge--neutral">{typeLabel(alert.type)}</span>
                <span className={`badge ${STATUS_TONE[alert.status]}`}>{t.labels.alertStatus[alert.status]}</span>
              </div>
              <h3>{alert.title}</h3>
              <p className="alert-desc">{alert.description}</p>
              <div className="alert-meta">
                <span>
                  <Icon name="package" size={14} />
                  {alert.skuName}
                  {alert.sku !== '—' ? ` · ${alert.sku}` : ''}
                </span>
                <span>
                  <Icon name="mapPin" size={14} />
                  {alert.location}
                </span>
                <span>
                  <Icon name="calendar" size={14} />
                  {formatDateLong(alert.createdAt, locale)}
                </span>
              </div>
              {alert.recommendedAction ? (
                <div className="action-box">
                  <Icon name="sparkles" size={16} />
                  <div>
                    <strong>{a.actionTitle}</strong>
                    {alert.recommendedAction}
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}

      <p className="table-footer" style={{ borderTop: 0, padding: '14px 2px 0' }}>
        <span>{interpolate(a.footerShowing, { shown: filtered.length, total: alerts.length })}</span>
        <span>{a.footerNote}</span>
      </p>
    </>
  )
}
