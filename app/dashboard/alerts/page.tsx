import type { Metadata } from 'next'
import Link from 'next/link'
import { Icon } from '@/components/icons'
import { DemoBanner, EmptyState, PageHeader } from '@/components/ui'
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
      <PageHeader
        eyebrow={a.eyebrow}
        title={a.title}
        description={a.description}
        actions={
          <>
            <Link href="/dashboard/manage?tab=products" className="btn btn-outline btn-sm">
              <Icon name="plus" size={15} />
              {t.manage.quick.addItem}
            </Link>
            <Link href="/dashboard/planner" className="btn btn-primary btn-sm">
              <Icon name="planner" size={15} />
              {a.testScenario}
            </Link>
          </>
        }
      />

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
