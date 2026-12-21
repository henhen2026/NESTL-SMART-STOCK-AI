import type { Metadata } from 'next'
import { DemoBanner, EmptyState, PageHeader } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { PlannerSimulator } from './planner-simulator'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.planner.metaTitle,
    description: t.planner.metaDesc,
  }
}

export default async function PlannerPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const p = t.planner
  const viewer = await requireViewer()
  const data = await getDashboardData(viewer, locale)

  return (
    <>
      <PageHeader eyebrow={p.eyebrow} title={p.title} description={p.description} />

      <DemoBanner isDemo={data.isDemo} />

      {data.inventory.length === 0 ? (
        <div className="card">
          <EmptyState icon="planner" title={p.emptyTitle} description={p.emptyDesc} />
        </div>
      ) : (
        <PlannerSimulator records={data.inventory} />
      )}
    </>
  )
}
