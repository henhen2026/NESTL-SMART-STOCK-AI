import type { ReactNode } from 'react'
import { DashboardShell } from '@/components/dashboard/shell'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { getLocale } from '@/lib/i18n/server'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  const viewer = await requireViewer()
  const data = await getDashboardData(viewer, locale)
  const openAlerts = data.alerts.filter((alert) => alert.status === 'open').length

  return (
    <DashboardShell
      viewer={viewer}
      alertCount={openAlerts}
      snapshotDate={data.snapshotDate}
      isDemo={data.isDemo}
    >
      {children}
    </DashboardShell>
  )
}
