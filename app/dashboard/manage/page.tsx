import type { Metadata } from 'next'
import Link from 'next/link'
import { Icon } from '@/components/icons'
import { DemoBanner, Notice, PageHeader } from '@/components/ui'
import { canManageMaster, canManageOperations, requireViewer } from '@/lib/auth'
import { getDashboardData } from '@/lib/data/dashboard'
import { getManageData } from '@/lib/data/master'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { ManageClient } from './manage-client'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.manage.metaTitle,
    description: t.manage.metaDesc,
  }
}

export default async function ManagePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const m = t.manage
  const viewer = await requireViewer()
  const [data, manage, params] = await Promise.all([
    getDashboardData(viewer, locale),
    getManageData(viewer),
    searchParams,
  ])
  const tabParam = Array.isArray(params.tab) ? params.tab[0] : params.tab
  const today = new Date().toISOString().slice(0, 10)

  return (
    <>
      <PageHeader
        eyebrow={m.eyebrow}
        title={m.title}
        description={m.description}
        actions={
          <Link href="/dashboard" className="btn btn-outline btn-sm">
            <Icon name="dashboard" size={15} />
            {m.back}
          </Link>
        }
      />

      <DemoBanner isDemo={data.isDemo} />

      {data.isDemo || !manage.isLive ? (
        <section className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{m.demoTitle}</h2>
              <p className="card-sub">{m.demoBody}</p>
            </div>
          </div>
          <div className="row wrap mt-16">
            <Link href="/login" className="btn btn-primary btn-sm">
              <Icon name="lock" size={15} />
              {m.signIn}
            </Link>
            <Link href="/dashboard" className="btn btn-outline btn-sm">
              <Icon name="dashboard" size={15} />
              {m.back}
            </Link>
          </div>
        </section>
      ) : (
        <div className="stack">
          <Notice tone="info">{m.readOnlyHint}</Notice>
          <ManageClient
            products={manage.products}
            projects={manage.projects}
            locations={manage.locations}
            scenarios={manage.scenarios}
            positions={data.inventory}
            alerts={data.alerts}
            canManageMaster={canManageMaster(viewer.role)}
            canManageOps={canManageOperations(viewer.role)}
            today={today}
            initialTab={tabParam}
          />
        </div>
      )}
    </>
  )
}
