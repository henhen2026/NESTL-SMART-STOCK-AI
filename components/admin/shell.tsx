'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { logoutAction } from '@/app/login/actions'
import { Brand } from '@/components/brand'
import { Icon, type IconName } from '@/components/icons'
import { LanguageSwitcher } from '@/components/language-switcher'
import { useI18n } from '@/lib/i18n/provider'
import type { Viewer } from '@/lib/types'

type AdminNavItem = {
  href: string
  label: string
  icon: IconName
}

function isActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AdminShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const { t } = useI18n()
  const a = t.admin
  const pathname = usePathname() ?? '/admin'
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const mainNav: AdminNavItem[] = [
    { href: '/admin', label: a.nav.overview, icon: 'dashboard' },
    { href: '/admin/users', label: a.nav.users, icon: 'user' },
    { href: '/admin/audit', label: a.nav.audit, icon: 'fileText' },
  ]
  const shortcutNav: AdminNavItem[] = [
    { href: '/dashboard/manage', label: a.nav.data, icon: 'layers' },
    { href: '/dashboard', label: a.nav.dashboard, icon: 'arrowUpRight' },
  ]

  const title = pathname.startsWith('/admin/users')
    ? a.topbar.usersTitle
    : pathname.startsWith('/admin/audit')
      ? a.topbar.auditTitle
      : a.topbar.overviewTitle
  const subtitle = pathname.startsWith('/admin/users')
    ? a.topbar.usersSub
    : pathname.startsWith('/admin/audit')
      ? a.topbar.auditSub
      : a.topbar.overviewSub

  const renderLink = (item: AdminNavItem) => {
    const active = item.href.startsWith('/admin') && isActive(pathname, item.href)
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
  }

  return (
    <div className="shell admin-shell">
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label={a.navAria}>
        <div className="sidebar-inner">
          <div className="sidebar-brand">
            <Brand href="/admin" />
          </div>
          <span className="admin-brand-tag">
            <Icon name="shield" size={13} />
            {a.brandSub}
          </span>

          <nav className="side-nav" aria-label={a.menuAria}>
            <span className="side-label">{a.sideMain}</span>
            {mainNav.map(renderLink)}
            <span className="side-label">{a.sideLinks}</span>
            {shortcutNav.map(renderLink)}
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
              <div className="topbar-title">{title}</div>
              <div className="topbar-sub">{subtitle}</div>
            </div>
          </div>

          <div className="topbar-actions">
            <LanguageSwitcher />
            <span className="badge topbar-mode badge--ok" title={a.brandSub}>
              <span className="dot" />
              {a.liveBadge}
            </span>
            <div className="user-chip" title={`${viewer.name} · ${viewer.email}`}>
              <span className="avatar">{viewer.initials}</span>
              <span className="user-chip-meta">
                <strong>{viewer.name}</strong>
                <span>{t.labels.role[viewer.role] ?? viewer.role}</span>
              </span>
            </div>
            <form action={logoutAction}>
              <button type="submit" className="logout-btn" aria-label={a.logoutAria}>
                <Icon name="logout" size={16} />
                <span>{a.logout}</span>
              </button>
            </form>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  )
}
