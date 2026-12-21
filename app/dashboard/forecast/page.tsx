import type { Metadata } from 'next'
import { PageHeader, DemoBanner, EmptyState } from '@/components/ui'
import { requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { formatDateLong } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getLocale } from '@/lib/i18n/server'
import { ForecastExplorer } from './forecast-explorer'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.forecast.metaTitle,
    description: t.forecast.metaDesc,
  }
}

export default async function ForecastPage() {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const f = t.forecast
  const viewer = await requireViewer()
  const data = await getDashboardData(viewer, locale)

  return (
    <>
      <PageHeader
        eyebrow={f.eyebrow}
        title={f.title}
        description={interpolate(f.description, { date: formatDateLong(data.snapshotDate, locale) })}
      />

      <DemoBanner isDemo={data.isDemo} />

      {data.skuForecasts.length === 0 ? (
        <div className="card">
          <EmptyState icon="forecast" title={f.emptyTitle} description={f.emptyDesc} />
        </div>
      ) : (
        <ForecastExplorer forecasts={data.skuForecasts} modelMetrics={data.modelMetrics} />
      )}
    </>
  )
}
