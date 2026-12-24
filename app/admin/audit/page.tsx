import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { getAdminAudit } from '@/lib/data/admin'
import { formatDateTime } from '@/lib/format'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  return {
    title: t.admin.topbar.auditTitle,
    description: t.admin.topbar.auditSub,
  }
}

const ENTITIES = ['user', 'product', 'location', 'inventory', 'alert', 'scenario', 'project'] as const

const ACTION_TONE: Record<string, string> = {
  create: 'badge--ok',
  update: 'badge--medium',
  delete: 'badge--critical',
  toggle: 'badge--warn',
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string | string[] }>
}) {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const a = t.admin.audit
  const viewer = await requireAdmin()
  const params = await searchParams
  const raw = Array.isArray(params.entity) ? params.entity[0] : params.entity
  const entity = raw && (ENTITIES as readonly string[]).includes(raw) ? raw : null
  const entries = await getAdminAudit(viewer, entity, 200)
  const labels = a.entities as Record<string, string>
  const entityLabel = (value: string) => labels[value] ?? value

  return (
    <div className="stack">
      <article className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">{a.title}</h2>
            <p className="card-sub">{a.sub}</p>
          </div>
        </div>

        <div className="table-toolbar" style={{ borderBottom: 0 }}>
          <div className="filter-chips" role="group" aria-label={a.colEntity}>
            <Link href="/admin/audit" className={`filter-chip${entity === null ? ' active' : ''}`}>
              {a.all}
            </Link>
            {ENTITIES.map((key) => (
              <Link
                key={key}
                href={`/admin/audit?entity=${key}`}
                className={`filter-chip${entity === key ? ' active' : ''}`}
              >
                {entityLabel(key)}
              </Link>
            ))}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="manage-empty">{a.empty}</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{a.colTime}</th>
                  <th>{a.colActor}</th>
                  <th>{a.colAction}</th>
                  <th>{a.colEntity}</th>
                  <th>{a.colMeta}</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="nowrap muted">{formatDateTime(entry.createdAt, locale)}</td>
                    <td>
                      <span className="cell-main">{entry.actor || a.systemActor}</span>
                      {entry.actorEmail ? <span className="cell-sku">{entry.actorEmail}</span> : null}
                    </td>
                    <td>
                      <span className={`badge ${ACTION_TONE[entry.action] ?? 'badge--neutral'}`}>
                        {entry.action}
                      </span>
                    </td>
                    <td>
                      <span className="cell-main">{entityLabel(entry.entity)}</span>
                      {entry.entityId ? <span className="cell-sku mono">{entry.entityId}</span> : null}
                    </td>
                    <td>
                      <span className="admin-meta-cell mono">{entry.metadata || '—'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  )
}
