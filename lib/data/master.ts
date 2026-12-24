import { cache } from 'react'
import { getSql } from '@/lib/db'
import { isDatabaseConfigured } from '@/lib/env'
import type { Viewer } from '@/lib/types'

export type MasterProduct = {
  id: string
  sku: string
  name: string
  brand: string
  category: string
  unit: string
  caseSize: number
  shelfLifeDays: number | null
  unitCost: number
  isActive: boolean
}

export type MasterLocation = {
  id: string
  code: string
  name: string
  type: string
  city: string
  region: string
  leadTimeDays: number
  isActive: boolean
}

export type MasterScenario = {
  id: string
  name: string
  productId: string | null
  productName: string
  locationId: string | null
  locationName: string
  assumptions: {
    promoUpliftPct?: number
    demandChangePct?: number
    leadTimeDeltaDays?: number
    serviceLevelPct?: number
  }
  result: {
    orderQty?: number
    baselineOrderQty?: number
    orderValue?: number
    stockoutRiskPct?: number
  }
  createdBy: string
  createdAt: string
}

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed'

export type MasterProject = {
  id: string
  code: string
  name: string
  description: string
  owner: string
  status: ProjectStatus
  startDate: string | null
  targetDate: string | null
  budget: number | null
  productId: string | null
  productName: string
  locationId: string | null
  locationName: string
  createdBy: string
  createdAt: string
}

export type ManageData = {
  isLive: boolean
  products: MasterProduct[]
  locations: MasterLocation[]
  scenarios: MasterScenario[]
  projects: MasterProject[]
}

const PROJECT_STATUSES: ProjectStatus[] = ['planning', 'active', 'on_hold', 'completed']

function toProjectStatus(value: unknown): ProjectStatus {
  return typeof value === 'string' && (PROJECT_STATUSES as string[]).includes(value)
    ? (value as ProjectStatus)
    : 'planning'
}

function toDateOnly(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  const text = String(value)
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : null
}

function toNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : fallback
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

/**
 * Data master untuk halaman Manajemen Data (produk, lokasi, skenario tersimpan).
 * Hanya membaca Neon pada mode live; mode demo mengembalikan daftar kosong.
 */
export const getManageData = cache(async (viewer: Viewer): Promise<ManageData> => {
  const empty: ManageData = { isLive: false, products: [], locations: [], scenarios: [], projects: [] }
  if (viewer.mode === 'demo' || !isDatabaseConfigured()) return empty

  const sql = getSql()
  const [productRows, locationRows, scenarioRows, projectRows] = await Promise.all([
    sql`select id, sku, name, brand, category, unit, case_size, shelf_life_days, unit_cost, is_active
        from public.products order by is_active desc, sku asc`,
    sql`select id, code, name, type, city, region, lead_time_days, is_active
        from public.locations order by is_active desc, code asc`,
    sql`select s.id, s.name, s.product_id, s.location_id, s.assumptions, s.result, s.created_at,
               p.name as product_name, p.sku as product_sku, l.name as location_name,
               u.full_name as created_by_name
        from public.scenarios s
        left join public.products p on p.id = s.product_id
        left join public.locations l on l.id = s.location_id
        left join public.app_users u on u.id = s.created_by
        order by s.created_at desc limit 100`,
    sql`select pr.id, pr.code, pr.name, pr.description, pr.owner, pr.status, pr.start_date, pr.target_date,
               pr.budget, pr.product_id, pr.location_id, pr.created_at,
               p.name as product_name, p.sku as product_sku,
               l.name as location_name, l.code as location_code,
               u.full_name as created_by_name
        from public.projects pr
        left join public.products p on p.id = pr.product_id
        left join public.locations l on l.id = pr.location_id
        left join public.app_users u on u.id = pr.created_by
        order by pr.created_at desc limit 100`,
  ])

  const products: MasterProduct[] = (productRows as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    sku: String(row.sku ?? ''),
    name: String(row.name ?? ''),
    brand: String(row.brand ?? ''),
    category: String(row.category ?? ''),
    unit: String(row.unit ?? 'case'),
    caseSize: toNumber(row.case_size, 1),
    shelfLifeDays: row.shelf_life_days === null || row.shelf_life_days === undefined ? null : toNumber(row.shelf_life_days),
    unitCost: toNumber(row.unit_cost),
    isActive: Boolean(row.is_active),
  }))

  const locations: MasterLocation[] = (locationRows as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    type: String(row.type ?? 'dc'),
    city: String(row.city ?? ''),
    region: String(row.region ?? ''),
    leadTimeDays: toNumber(row.lead_time_days, 7),
    isActive: Boolean(row.is_active),
  }))

  const scenarios: MasterScenario[] = (scenarioRows as Array<Record<string, unknown>>).map((row) => {
    const assumptions = toRecord(row.assumptions)
    const result = toRecord(row.result)
    return {
      id: String(row.id),
      name: String(row.name ?? ''),
      productId: row.product_id ? String(row.product_id) : null,
      productName: row.product_name
        ? `${String(row.product_name)}${row.product_sku ? ` (${String(row.product_sku)})` : ''}`
        : '—',
      locationId: row.location_id ? String(row.location_id) : null,
      locationName: row.location_name ? String(row.location_name) : '—',
      assumptions: {
        promoUpliftPct: toNumber(assumptions.promoUpliftPct),
        demandChangePct: toNumber(assumptions.demandChangePct),
        leadTimeDeltaDays: toNumber(assumptions.leadTimeDeltaDays),
        serviceLevelPct: toNumber(assumptions.serviceLevelPct, 97),
      },
      result: {
        orderQty: toNumber(result.orderQty),
        baselineOrderQty: toNumber(result.baselineOrderQty),
        orderValue: toNumber(result.orderValue),
        stockoutRiskPct: toNumber(result.stockoutRiskPct),
      },
      createdBy: String(row.created_by_name ?? ''),
      createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
    }
  })

  const projects: MasterProject[] = (projectRows as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    owner: String(row.owner ?? ''),
    status: toProjectStatus(row.status),
    startDate: toDateOnly(row.start_date),
    targetDate: toDateOnly(row.target_date),
    budget: toNullableNumber(row.budget),
    productId: row.product_id ? String(row.product_id) : null,
    productName: row.product_name
      ? `${String(row.product_name)}${row.product_sku ? ` (${String(row.product_sku)})` : ''}`
      : '—',
    locationId: row.location_id ? String(row.location_id) : null,
    locationName: row.location_name
      ? `${String(row.location_name)}${row.location_code ? ` (${String(row.location_code)})` : ''}`
      : '—',
    createdBy: String(row.created_by_name ?? ''),
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  }))

  return { isLive: true, products, locations, scenarios, projects }
})
