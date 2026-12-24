import type { Metadata } from 'next'
import Link from 'next/link'
import { Icon } from '@/components/icons'
import { DemoBanner, EmptyState, PageHeader } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { formatDateLong } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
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
      <PageHeader
        eyebrow={inv.eyebrow}
        title={inv.title}
        description={interpolate(inv.description, { date: formatDateLong(data.snapshotDate, locale) })}
        actions={
          <>
            <Link href="/dashboard/manage?tab=inventory" className="btn btn-outline btn-sm">
              <Icon name="refresh" size={15} />
              {t.manage.quick.addStock}
            </Link>
            <Link href="/dashboard/manage?tab=products" className="btn btn-primary btn-sm">
              <Icon name="plus" size={15} />
              {t.manage.quick.addItem}
            </Link>
          </>
        }
      />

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
