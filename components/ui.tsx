'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon, type IconName } from '@/components/icons'
import { useI18n } from '@/lib/i18n/provider'
import type { AlertSeverity, InventoryStatus, Kpi } from '@/lib/types'

export function StatusBadge({ status }: { status: InventoryStatus }) {
  const { t } = useI18n()
  const tone: Record<InventoryStatus, string> = {
    critical: 'badge--critical',
    low: 'badge--high',
    healthy: 'badge--healthy',
    overstock: 'badge--overstock',
  }
  return (
    <span className={`badge ${tone[status]}`}>
      <span className="dot" />
      {t.labels.status[status]}
    </span>
  )
}

export function SeverityBadge({ severity }: { severity: AlertSeverity }) {
  const { t } = useI18n()
  const tone: Record<AlertSeverity, string> = {
    critical: 'badge--critical',
    high: 'badge--high',
    medium: 'badge--medium',
    low: 'badge--low',
  }
  return (
    <span className={`badge ${tone[severity]}`}>
      <span className="dot" />
      {t.labels.severity[severity]}
    </span>
  )
}

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="page-head">
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-head-actions">{actions}</div> : null}
    </header>
  )
}

export function KpiCard({ kpi, icon }: { kpi: Kpi; icon: IconName }) {
  const tone = !kpi.positive ? ' kpi-card--bad' : kpi.trend === 'flat' ? '' : ' kpi-card--good'
  const trendClass = kpi.trend === 'flat' ? 'trend trend--flat' : kpi.positive ? 'trend' : 'trend trend--bad'
  return (
    <article className={`kpi-card${tone}`}>
      <div className="kpi-top">
        <span className="kpi-label">{kpi.label}</span>
        <span className="kpi-icon">
          <Icon name={icon} size={17} />
        </span>
      </div>
      <div className="kpi-value">
        {kpi.value}
        {kpi.unit ? <small>{kpi.unit}</small> : null}
      </div>
      <div className="kpi-foot">
        <span className={trendClass}>
          {kpi.trend === 'up' ? <Icon name="arrowUp" size={12} /> : null}
          {kpi.trend === 'down' ? <Icon name="arrowDown" size={12} /> : null}
          {kpi.delta}
        </span>
        <span className="kpi-hint">{kpi.hint}</span>
      </div>
    </article>
  )
}

type EmptyStateProps = {
  icon?: IconName
  title: string
  description?: string
  children?: ReactNode
}

export function EmptyState({ icon = 'inventory', title, description, children }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {children}
    </div>
  )
}

export function DemoBanner({ isDemo }: { isDemo: boolean }) {
  const { t } = useI18n()
  if (!isDemo) return null
  return (
    <div className="demo-banner" role="status">
      <span>
        <strong>{t.demo.bannerTitle}</strong> — {t.demo.bannerText}
      </span>
      <Link href="/dashboard/data">{t.demo.bannerLink}</Link>
    </div>
  )
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn'
  children: ReactNode
}) {
  return (
    <div className={`notice${tone === 'warn' ? ' notice--warn' : ''}`}>
      <Icon name={tone === 'warn' ? 'warning' : 'info'} size={16} />
      <div>{children}</div>
    </div>
  )
}
