import type { Metadata } from 'next'
import { DemoBanner, EmptyState } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { AlertCenter } from './alert-center'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.alerts.metaTitle,
    description: t.alerts.metaDesc,
  }
}

export default async function AlertsPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const a = t.alerts
  const viewer = await requireViewer()
  const data = await getDashboardData(viewer, locale)

  return (
    <>
      <DemoBanner isDemo={data.isDemo} />

      {data.alerts.length === 0 ? (
        <div className="card">
          <EmptyState icon="alerts" title={a.emptyTitle} description={a.emptyDesc} />
        </div>
      ) : (
        <AlertCenter alerts={data.alerts} />
      )}
    </>
  )
}
