'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { logoutAction } from '@/app/login/actions'
import { Brand } from '@/components/brand'
import { Icon, type IconName } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { formatDateLong } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import type { Viewer } from '@/lib/types'

type NavItem = {
  href: string
  label: string
  icon: IconName
  count?: number
}

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function DashboardShell({
  viewer,
  alertCount,
  snapshotDate,
  isDemo,
  children,
}: {
  viewer: Viewer
  alertCount: number
  snapshotDate: string
  isDemo: boolean
  children: ReactNode
}) {
  const { locale, t } = useI18n()
  const pathname = usePathname() ?? '/dashboard'
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const pageLabels: Array<[string, string]> = [
    ['/dashboard/forecast', t.shell.pageLabels.forecast],
    ['/dashboard/inventory', t.shell.pageLabels.inventory],
    ['/dashboard/planner', t.shell.pageLabels.planner],
    ['/dashboard/alerts', t.shell.pageLabels.alerts],
    ['/dashboard/manage', t.shell.pageLabels.manage],
    ['/dashboard/data', t.shell.pageLabels.data],
    ['/dashboard/settings', t.shell.pageLabels.settings],
  ]
  const currentPageLabel = (): string => {
    if (pathname === '/dashboard') return t.shell.pageLabels.controlTower
    const match = pageLabels.find(([href]) => pathname === href || pathname.startsWith(`${href}/`))
    return match ? match[1] : t.shell.pageLabels.dashboard
  }

  const currentPageDescription = (): string => {
    const date = formatDateLong(snapshotDate, locale)
    if (pathname === '/dashboard') return interpolate(t.controlTower.description, { date })
    if (pathname.startsWith('/dashboard/forecast')) return interpolate(t.forecast.description, { date })
    if (pathname.startsWith('/dashboard/inventory')) return interpolate(t.inventory.description, { date })
    if (pathname.startsWith('/dashboard/planner')) return t.planner.description
    if (pathname.startsWith('/dashboard/alerts')) return t.alerts.description
    if (pathname.startsWith('/dashboard/manage')) return t.manage.description
    if (pathname.startsWith('/dashboard/data')) return t.dataPage.description
    if (pathname.startsWith('/dashboard/settings')) return t.settings.description
    return ''
  }

  const primaryNav: NavItem[] = [
    { href: '/dashboard', label: t.shell.nav.controlTower, icon: 'dashboard' },
    { href: '/dashboard/forecast', label: t.shell.nav.forecast, icon: 'forecast' },
    { href: '/dashboard/inventory', label: t.shell.nav.inventory, icon: 'inventory' },
    { href: '/dashboard/planner', label: t.shell.nav.planner, icon: 'planner' },
    { href: '/dashboard/alerts', label: t.shell.nav.alerts, icon: 'alerts', count: alertCount },
  ]
  const secondaryNav: NavItem[] = [
    { href: '/dashboard/manage', label: t.shell.nav.manage, icon: 'layers' },
    { href: '/dashboard/data', label: t.shell.nav.data, icon: 'data' },
    { href: '/dashboard/settings', label: t.shell.nav.settings, icon: 'settings' },
    ...(viewer.role === 'admin'
      ? [{ href: '/admin', label: t.shell.nav.admin, icon: 'shield' as IconName }]
      : []),
  ]

  const label = currentPageLabel()
  const subtitle = currentPageDescription()

  return (
    <div className="shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label={t.shell.navAria}>
        <div className="sidebar-inner">
          <div className="sidebar-brand">
            <Brand href="/" />
          </div>

          <nav className="side-nav" aria-label={t.shell.menuAria}>
            <span className="side-label">{t.shell.sideOps}</span>
            {primaryNav.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`side-link${active ? ' active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                  {item.count && item.count > 0 ? <span className="side-count">{item.count}</span> : null}
                </Link>
              )
            })}

            <span className="side-label">{t.shell.sideData}</span>
            {secondaryNav.map((item) => {
              const active = isActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`side-link${active ? ' active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>
      </aside>

      <button
        type="button"
        className={`sidebar-overlay${open ? ' open' : ''}`}
        aria-label={t.shell.closeMenu}
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
      />

      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={open ? t.shell.closeMenuShort : t.shell.openMenu}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              <Icon name={open ? 'close' : 'menu'} size={19} />
            </button>
            <div className="topbar-heading">
              <div className="topbar-title">{label}</div>
              {subtitle ? <div className="topbar-sub">{subtitle}</div> : null}
            </div>
          </div>

          <div className="topbar-actions">
            <LanguageSwitcher />
            <span
              className={`badge topbar-mode ${isDemo ? 'badge--lime' : 'badge--ok'}`}
              title={isDemo ? t.shell.demoTitle : t.shell.liveTitle}
            >
              <span className="dot" />
              {isDemo ? t.shell.demoBadge : t.shell.liveBadge}
            </span>
            <div className="user-chip" title={`${viewer.name} · ${viewer.email}`}>
              <span className="avatar">{viewer.initials}</span>
              <span className="user-chip-meta">
                <strong>{viewer.name}</strong>
                <span>{t.labels.role[viewer.role] ?? viewer.role}</span>
              </span>
            </div>
            <form action={logoutAction}>
              <button type="submit" className="logout-btn" aria-label={t.shell.logoutAria}>
                <Icon name="logout" size={16} />
                <span>{t.shell.logout}</span>
              </button>
            </form>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  )
}
