import { cache } from 'react'
import { getSql } from '@/lib/db'
import { isDatabaseConfigured } from '@/lib/env'
import type { Role, Viewer } from '@/lib/types'

export type AdminUser = {
  id: string
  email: string
  name: string
  role: Role
  isActive: boolean
  createdAt: string
}

export type AdminAuditEntry = {
  id: string
  actor: string
  actorEmail: string
  action: string
  entity: string
  entityId: string | null
  metadata: string
  createdAt: string
}

export type AdminDataSource = {
  name: string
  kind: string
  status: string
  lastSyncedAt: string | null
  freshnessSla: string
  notes: string
}

export type AdminCounts = {
  usersTotal: number
  usersActive: number
  activeSessions: number
  products: number
  locations: number
  inventoryRows: number
  alertsTotal: number
  alertsOpen: number
  scenarios: number
  projects: number
}

export type AdminOverview = {
  counts: AdminCounts
  users: AdminUser[]
  audit: AdminAuditEntry[]
  sources: AdminDataSource[]
  snapshotDate: string | null
}

const ROLES: Role[] = ['planner', 'manager', 'admin', 'viewer']

function toRole(value: unknown): Role {
  return typeof value === 'string' && (ROLES as string[]).includes(value) ? (value as Role) : 'viewer'
}

function toNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : 0
}

function toIso(value: unknown): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

function toDateOnly(value: unknown): string | null {
  if (!value) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  const text = String(value)
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null
}

function canReadAdmin(viewer: Viewer): boolean {
  return viewer.mode === 'live' && viewer.role === 'admin' && isDatabaseConfigured()
}

function mapUser(row: Record<string, unknown>): AdminUser {
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    name: String(row.full_name ?? '').trim() || String(row.email ?? '').split('@')[0],
    role: toRole(row.role),
    isActive: Boolean(row.is_active),
    createdAt: toIso(row.created_at),
  }
}

/** Daftar seluruh pengguna live (khusus administrator). */
export const getAdminUsers = cache(async (viewer: Viewer): Promise<AdminUser[]> => {
  if (!canReadAdmin(viewer)) return []
  try {
    const sql = getSql()
    const rows = (await sql`
      select id, email, full_name, role, is_active, created_at
      from public.app_users
      order by created_at asc, email asc
    `) as unknown as Array<Record<string, unknown>>
    return rows.map(mapUser)
  } catch {
    return []
  }
})

/** Riwayat audit terbaru, opsional difilter per entitas (khusus administrator). */
export const getAdminAudit = cache(
  async (viewer: Viewer, entity: string | null = null, limit = 200): Promise<AdminAuditEntry[]> => {
    if (!canReadAdmin(viewer)) return []
    const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 200)
    try {
      const sql = getSql()
      const rows = (entity
        ? await sql`
            select a.id, a.action, a.entity, a.entity_id, a.metadata, a.created_at,
                   u.full_name as actor_name, u.email as actor_email
            from public.audit_logs a
            left join public.app_users u on u.id = a.user_id
            where a.entity = ${entity}
            order by a.id desc
            limit ${safeLimit}
          `
        : await sql`
            select a.id, a.action, a.entity, a.entity_id, a.metadata, a.created_at,
                   u.full_name as actor_name, u.email as actor_email
            from public.audit_logs a
            left join public.app_users u on u.id = a.user_id
            order by a.id desc
            limit ${safeLimit}
          `) as unknown as Array<Record<string, unknown>>
      return rows.map((row) => {
        const metadata = row.metadata
        return {
          id: String(row.id),
          actor: String(row.actor_name ?? '').trim(),
          actorEmail: String(row.actor_email ?? ''),
          action: String(row.action ?? ''),
          entity: String(row.entity ?? ''),
          entityId: row.entity_id ? String(row.entity_id) : null,
          metadata:
            metadata && typeof metadata === 'object' && Object.keys(metadata as Record<string, unknown>).length > 0
              ? JSON.stringify(metadata)
              : '',
          createdAt: toIso(row.created_at),
        }
      })
    } catch {
      return []
    }
  },
)

/** Ringkasan konsol admin: jumlah data, pengguna terbaru, audit terbaru, dan sumber data. */
export const getAdminOverview = cache(async (viewer: Viewer): Promise<AdminOverview> => {
  const empty: AdminOverview = {
    counts: {
      usersTotal: 0,
      usersActive: 0,
      activeSessions: 0,
      products: 0,
      locations: 0,
      inventoryRows: 0,
      alertsTotal: 0,
      alertsOpen: 0,
      scenarios: 0,
      projects: 0,
    },
    users: [],
    audit: [],
    sources: [],
    snapshotDate: null,
  }
  if (!canReadAdmin(viewer)) return empty

  try {
    const sql = getSql()
    const [countRows, snapshotRows, sourceRows, users, audit] = await Promise.all([
      sql`
        select
          (select count(*)::int from public.app_users) as users_total,
          (select count(*)::int from public.app_users where is_active = true) as users_active,
          (select count(*)::int from public.user_sessions where expires_at > now()) as active_sessions,
          (select count(*)::int from public.products) as products,
          (select count(*)::int from public.locations) as locations,
          (select count(*)::int from public.inventory_snapshots) as inventory_rows,
          (select count(*)::int from public.alerts) as alerts_total,
          (select count(*)::int from public.alerts where status = 'open') as alerts_open,
          (select count(*)::int from public.scenarios) as scenarios,
          (select count(*)::int from public.projects) as projects
      `,
      sql`select max(snapshot_date)::text as snapshot_date from public.inventory_snapshots`,
      sql`
        select name, kind, status, last_synced_at, freshness_sla, notes
        from public.data_sources
        order by name asc
        limit 20
      `,
      getAdminUsers(viewer),
      getAdminAudit(viewer, null, 8),
    ])

    const c = ((countRows as unknown as Array<Record<string, unknown>>)[0] ?? {}) as Record<string, unknown>
    const snapshot = ((snapshotRows as unknown as Array<Record<string, unknown>>)[0] ?? {}) as Record<string, unknown>
    const sources: AdminDataSource[] = (sourceRows as unknown as Array<Record<string, unknown>>).map((row) => ({
      name: String(row.name ?? ''),
      kind: String(row.kind ?? ''),
      status: String(row.status ?? 'pending'),
      lastSyncedAt: row.last_synced_at ? toIso(row.last_synced_at) : null,
      freshnessSla: String(row.freshness_sla ?? ''),
      notes: String(row.notes ?? ''),
    }))

    return {
      counts: {
        usersTotal: toNumber(c.users_total),
        usersActive: toNumber(c.users_active),
        activeSessions: toNumber(c.active_sessions),
        products: toNumber(c.products),
        locations: toNumber(c.locations),
        inventoryRows: toNumber(c.inventory_rows),
        alertsTotal: toNumber(c.alerts_total),
        alertsOpen: toNumber(c.alerts_open),
        scenarios: toNumber(c.scenarios),
        projects: toNumber(c.projects),
      },
      users,
      audit,
      sources,
      snapshotDate: toDateOnly(snapshot.snapshot_date),
    }
  } catch {
    return empty
  }
})
