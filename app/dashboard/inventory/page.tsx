import type { Metadata } from 'next'
import { DemoBanner, EmptyState } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { InventoryTable } from './inventory-table'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.inventory.metaTitle,
    description: t.inventory.metaDesc,
  }
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const inv = t.inventory
  const viewer = await requireViewer()
  const [data, params] = await Promise.all([getDashboardData(viewer, locale), searchParams])
  const initialQuery = typeof params.q === 'string' ? params.q : ''

  return (
    <>
      <DemoBanner isDemo={data.isDemo} />

      {data.inventory.length === 0 ? (
        <div className="card">
          <EmptyState icon="inventory" title={inv.emptyTitle} description={inv.emptyDesc} />
        </div>
      ) : (
        <InventoryTable records={data.inventory} initialQuery={initialQuery} />
      )}
    </>
  )
}
