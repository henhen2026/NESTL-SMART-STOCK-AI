'use server'

import { revalidatePath } from 'next/cache'
import { canManageMaster, canManageOperations, getViewer } from '@/lib/auth'
import { getSql } from '@/lib/db'
import { isDatabaseConfigured } from '@/lib/env'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { getLocale } from '@/lib/i18n/server'
import { simulateScenario } from '@/lib/simulation'
import type { Viewer } from '@/lib/types'

export type ManageActionState = { ok?: string; error?: string } | undefined

type Sql = ReturnType<typeof getSql>
type Dictionary = ReturnType<typeof getDictionary>

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const LOCATION_TYPES = ['dc', 'plant', 'distributor'] as const
const ALERT_TYPES = ['stockout_risk', 'overstock', 'forecast_bias', 'expiry_risk', 'data_quality'] as const
const ALERT_SEVERITIES = ['critical', 'high', 'medium', 'low'] as const
const ALERT_STATUSES = ['open', 'acknowledged', 'resolved', 'dismissed'] as const

type Guard =
  | { ok: false; error: string }
  | { ok: true; viewer: Viewer; t: Dictionary; sql: Sql }

async function guard(level: 'master' | 'ops'): Promise<Guard> {
  const locale = await getLocale()
  const t = getDictionary(locale)
  const m = t.manage
  const viewer = await getViewer()
  if (!viewer) return { ok: false, error: m.errors.notLoggedIn }
  if (viewer.mode !== 'live' || !isDatabaseConfigured()) return { ok: false, error: m.errors.demoReadOnly }
  if (level === 'master' && !canManageMaster(viewer.role)) return { ok: false, error: m.errors.forbiddenMaster }
  if (level === 'ops' && !canManageOperations(viewer.role)) return { ok: false, error: m.errors.forbiddenOps }
  return { ok: true, viewer, t, sql: getSql() }
}

function text(formData: FormData, key: string, max = 240): string {
  const raw = formData.get(key)
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}

function uuidOrNull(formData: FormData, key: string): string | null {
  const value = text(formData, key)
  return UUID_RE.test(value) ? value : null
}

function numberOf(formData: FormData, key: string): number | null {
  const raw = text(formData, key, 40)
  if (raw === '') return null
  const parsed = Number(raw.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

function pgCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) return String((error as { code: unknown }).code)
  return ''
}

function refresh() {
  revalidatePath('/dashboard', 'layout')
}

async function audit(
  sql: Sql,
  viewerId: string,
  action: string,
  entity: string,
  entityId: string | null,
  metadata: Record<string, unknown>,
) {
  try {
    await sql`
      insert into public.audit_logs (user_id, action, entity, entity_id, metadata)
      values (${viewerId}, ${action}, ${entity}, ${entityId}, ${JSON.stringify(metadata)}::jsonb)
    `
  } catch {
    // Audit tidak boleh menggagalkan transaksi utama.
  }
}

function fail(error: unknown, t: Dictionary): ManageActionState {
  const code = pgCode(error)
  if (code === '23505') return { error: t.manage.errors.duplicate }
  if (code === '23503') return { error: t.manage.errors.notFound }
  return { error: t.manage.errors.generic }
}

/* -------------------------------------------------------------------------- */
/* Produk                                                                     */
/* -------------------------------------------------------------------------- */

export async function saveProductAction(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const g = await guard('master')
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const fl = t.manage.fieldLabels
  const errors = t.manage.errors

  const id = uuidOrNull(formData, 'id')
  const sku = text(formData, 'sku', 60)
  const name = text(formData, 'name', 160)
  const brand = text(formData, 'brand', 120)
  const category = text(formData, 'category', 120)
  const unit = text(formData, 'unit', 40) || 'case'
  const caseSize = numberOf(formData, 'caseSize')
  const shelfRaw = numberOf(formData, 'shelfLifeDays')
  const unitCost = numberOf(formData, 'unitCost')
  const isActive = formData.get('isActive') === '1'

  if (!sku) return { error: errors.required.replace('{field}', fl.sku) }
  if (!name) return { error: errors.required.replace('{field}', fl.name) }
  if (!brand) return { error: errors.required.replace('{field}', fl.brand) }
  if (!category) return { error: errors.required.replace('{field}', fl.category) }
  if (caseSize === null || !Number.isInteger(caseSize) || caseSize <= 0 || caseSize > 100000) {
    return { error: errors.invalidNumber.replace('{field}', fl.caseSize) }
  }
  if (unitCost === null || unitCost < 0 || unitCost > 1e12) {
    return { error: errors.invalidNumber.replace('{field}', fl.unitCost) }
  }
  if (shelfRaw !== null && (!Number.isInteger(shelfRaw) || shelfRaw <= 0 || shelfRaw > 36500)) {
    return { error: errors.invalidNumber.replace('{field}', fl.shelfLifeDays) }
  }
  const shelfLifeDays = shelfRaw === null ? null : shelfRaw

  try {
    let savedId = id
    if (id) {
      const rows = (await sql`
        update public.products
        set sku = ${sku}, name = ${name}, brand = ${brand}, category = ${category},
            unit = ${unit}, case_size = ${caseSize}, shelf_life_days = ${shelfLifeDays},
            unit_cost = ${unitCost}, is_active = ${isActive}
        where id = ${id}
        returning id
      `) as Array<{ id: string }>
      if (rows.length === 0) return { error: errors.notFound }
    } else {
      const rows = (await sql`
        insert into public.products (sku, name, brand, category, unit, case_size, shelf_life_days, unit_cost, is_active)
        values (${sku}, ${name}, ${brand}, ${category}, ${unit}, ${caseSize}, ${shelfLifeDays}, ${unitCost}, ${isActive})
        returning id
      `) as Array<{ id: string }>
      savedId = rows[0]?.id ?? null
    }
    await audit(sql, viewer.id, id ? 'update' : 'create', 'product', savedId, { sku, name })
    refresh()
    return { ok: t.manage.success.productSaved }
  } catch (error) {
    return fail(error, t)
  }
}

export async function toggleProductAction(formData: FormData): Promise<void> {
  const g = await guard('master')
  if (!g.ok) return
  const id = uuidOrNull(formData, 'id')
  if (!id) return
  try {
    const rows = (await g.sql`
      update public.products set is_active = not is_active where id = ${id} returning is_active, sku
    `) as Array<{ is_active: boolean; sku: string }>
    if (rows[0]) {
      await audit(g.sql, g.viewer.id, 'toggle', 'product', id, { sku: rows[0].sku, isActive: rows[0].is_active })
      refresh()
    }
  } catch {
    // Abaikan: UI akan menampilkan status terbaru dari server.
  }
}

/* -------------------------------------------------------------------------- */
/* Lokasi                                                                     */
/* -------------------------------------------------------------------------- */

export async function saveLocationAction(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const g = await guard('master')
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const fl = t.manage.fieldLabels
  const errors = t.manage.errors

  const id = uuidOrNull(formData, 'id')
  const code = text(formData, 'code', 40)
  const name = text(formData, 'name', 160)
  const type = text(formData, 'type', 20)
  const city = text(formData, 'city', 100)
  const region = text(formData, 'region', 100)
  const leadTimeDays = numberOf(formData, 'leadTimeDays')
  const isActive = formData.get('isActive') === '1'

  if (!code) return { error: errors.required.replace('{field}', fl.code) }
  if (!name) return { error: errors.required.replace('{field}', fl.name) }
  if (!(LOCATION_TYPES as readonly string[]).includes(type)) {
    return { error: errors.invalidValue.replace('{field}', fl.type) }
  }
  if (leadTimeDays === null || !Number.isInteger(leadTimeDays) || leadTimeDays < 0 || leadTimeDays > 365) {
    return { error: errors.invalidNumber.replace('{field}', fl.leadTimeDays) }
  }

  try {
    let savedId = id
    if (id) {
      const rows = (await sql`
        update public.locations
        set code = ${code}, name = ${name}, type = ${type}, city = ${city || null}, region = ${region || null},
            lead_time_days = ${leadTimeDays}, is_active = ${isActive}
        where id = ${id}
        returning id
      `) as Array<{ id: string }>
      if (rows.length === 0) return { error: errors.notFound }
    } else {
      const rows = (await sql`
        insert into public.locations (code, name, type, city, region, lead_time_days, is_active)
        values (${code}, ${name}, ${type}, ${city || null}, ${region || null}, ${leadTimeDays}, ${isActive})
        returning id
      `) as Array<{ id: string }>
      savedId = rows[0]?.id ?? null
    }
    await audit(sql, viewer.id, id ? 'update' : 'create', 'location', savedId, { code, name })
    refresh()
    return { ok: t.manage.success.locationSaved }
  } catch (error) {
    return fail(error, t)
  }
}

export async function toggleLocationAction(formData: FormData): Promise<void> {
  const g = await guard('master')
  if (!g.ok) return
  const id = uuidOrNull(formData, 'id')
  if (!id) return
  try {
    const rows = (await g.sql`
      update public.locations set is_active = not is_active where id = ${id} returning is_active, code
    `) as Array<{ is_active: boolean; code: string }>
    if (rows[0]) {
      await audit(g.sql, g.viewer.id, 'toggle', 'location', id, { code: rows[0].code, isActive: rows[0].is_active })
      refresh()
    }
  } catch {
    // Abaikan.
  }
}

/* -------------------------------------------------------------------------- */
/* Stok                                                                       */
/* -------------------------------------------------------------------------- */

export async function saveInventoryAction(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const g = await guard('master')
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const fl = t.manage.fieldLabels
  const errors = t.manage.errors

  const productId = uuidOrNull(formData, 'productId')
  const locationId = uuidOrNull(formData, 'locationId')
  const snapshotDate = text(formData, 'snapshotDate', 10)
  const onHand = numberOf(formData, 'onHand')
  const inTransit = numberOf(formData, 'inTransit')
  const reserved = numberOf(formData, 'reserved')
  const avgDailyDemand = numberOf(formData, 'avgDailyDemand')
  const safetyStock = numberOf(formData, 'safetyStock')
  const reorderPoint = numberOf(formData, 'reorderPoint')
  const leadTimeDays = numberOf(formData, 'leadTimeDays')

  if (!productId) return { error: errors.required.replace('{field}', fl.product) }
  if (!locationId) return { error: errors.required.replace('{field}', fl.location) }
  if (!DATE_RE.test(snapshotDate) || Number.isNaN(Date.parse(snapshotDate))) {
    return { error: errors.invalidValue.replace('{field}', fl.snapshotDate) }
  }
  const numericFields: Array<[string, number | null, string]> = [
    ['onHand', onHand, fl.onHand],
    ['inTransit', inTransit, fl.inTransit],
    ['reserved', reserved, fl.reserved],
    ['avgDailyDemand', avgDailyDemand, fl.avgDailyDemand],
    ['safetyStock', safetyStock, fl.safetyStock],
    ['reorderPoint', reorderPoint, fl.reorderPoint],
  ]
  for (const [, value, label] of numericFields) {
    if (value === null || value < 0 || value > 1e12) {
      return { error: errors.invalidNumber.replace('{field}', label) }
    }
  }
  if (leadTimeDays === null || !Number.isInteger(leadTimeDays) || leadTimeDays < 0 || leadTimeDays > 365) {
    return { error: errors.invalidNumber.replace('{field}', fl.leadTimeDays) }
  }

  try {
    const rows = (await sql`
      insert into public.inventory_snapshots
        (product_id, location_id, snapshot_date, on_hand_qty, in_transit_qty, reserved_qty,
         avg_daily_demand, safety_stock, reorder_point, lead_time_days)
      values
        (${productId}, ${locationId}, ${snapshotDate}, ${onHand}, ${inTransit}, ${reserved},
         ${avgDailyDemand}, ${safetyStock}, ${reorderPoint}, ${leadTimeDays})
      on conflict (product_id, location_id, snapshot_date) do update set
        on_hand_qty = excluded.on_hand_qty,
        in_transit_qty = excluded.in_transit_qty,
        reserved_qty = excluded.reserved_qty,
        avg_daily_demand = excluded.avg_daily_demand,
        safety_stock = excluded.safety_stock,
        reorder_point = excluded.reorder_point,
        lead_time_days = excluded.lead_time_days
      returning id
    `) as Array<{ id: string }>
    await audit(sql, viewer.id, 'upsert', 'inventory_snapshot', rows[0]?.id ?? null, {
      productId,
      locationId,
      snapshotDate,
      onHand,
    })
    refresh()
    return { ok: t.manage.success.inventorySaved }
  } catch (error) {
    return fail(error, t)
  }
}

/* -------------------------------------------------------------------------- */
/* Skenario                                                                   */
/* -------------------------------------------------------------------------- */

export async function saveScenarioAction(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const g = await guard('ops')
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const fl = t.manage.fieldLabels
  const errors = t.manage.errors

  const name = text(formData, 'name', 160)
  const productId = uuidOrNull(formData, 'productId')
  const locationId = uuidOrNull(formData, 'locationId')
  const promoUpliftPct = numberOf(formData, 'promoUpliftPct') ?? 0
  const demandChangePct = numberOf(formData, 'demandChangePct') ?? 0
  const leadTimeDeltaDays = numberOf(formData, 'leadTimeDeltaDays') ?? 0
  const serviceLevelPct = numberOf(formData, 'serviceLevelPct') ?? 97

  if (!name) return { error: errors.required.replace('{field}', fl.name) }
  if (!productId) return { error: errors.required.replace('{field}', fl.product) }
  if (!locationId) return { error: errors.required.replace('{field}', fl.location) }
  if (promoUpliftPct < 0 || promoUpliftPct > 100) {
    return { error: errors.invalidNumber.replace('{field}', fl.promoUpliftPct) }
  }
  if (demandChangePct < -100 || demandChangePct > 100) {
    return { error: errors.invalidNumber.replace('{field}', fl.demandChangePct) }
  }
  if (!Number.isInteger(leadTimeDeltaDays) || leadTimeDeltaDays < -30 || leadTimeDeltaDays > 60) {
    return { error: errors.invalidNumber.replace('{field}', fl.leadTimeDeltaDays) }
  }
  if (serviceLevelPct < 50 || serviceLevelPct > 99.99) {
    return { error: errors.invalidNumber.replace('{field}', fl.serviceLevelPct) }
  }

  try {
    const posRows = (await sql`
      select i.on_hand_qty, i.in_transit_qty, i.avg_daily_demand, i.lead_time_days,
             p.case_size, p.unit_cost
      from public.v_inventory_position i
      join public.products p on p.id = i.product_id
      where i.product_id = ${productId} and i.location_id = ${locationId}
      limit 1
    `) as Array<Record<string, unknown>>
    const pos = posRows[0]
    if (!pos) return { error: errors.notFound }

    const base = {
      onHand: Number(pos.on_hand_qty) || 0,
      inTransit: Number(pos.in_transit_qty) || 0,
      avgDailyDemand: Number(pos.avg_daily_demand) || 0,
      leadTimeDays: Number(pos.lead_time_days) || 7,
      caseSize: Math.max(1, Number(pos.case_size) || 1),
      unitCost: Number(pos.unit_cost) || 0,
    }
    const baseline = simulateScenario(base, {
      promoUpliftPct: 0,
      demandChangePct: 0,
      leadTimeDeltaDays: 0,
      serviceLevelPct: 97,
    })
    const scenario = simulateScenario(base, {
      promoUpliftPct,
      demandChangePct,
      leadTimeDeltaDays,
      serviceLevelPct,
    })

    const assumptions = { promoUpliftPct, demandChangePct, leadTimeDeltaDays, serviceLevelPct }
    const result = {
      baselineOrderQty: baseline.orderQty,
      orderQty: scenario.orderQty,
      orderValue: scenario.orderValue,
      stockoutRiskPct: scenario.stockoutRiskPct,
      safetyStock: scenario.safetyStock,
      reorderPoint: scenario.reorderPoint,
    }

    const rows = (await sql`
      insert into public.scenarios (name, product_id, location_id, assumptions, result, created_by)
      values (${name}, ${productId}, ${locationId}, ${JSON.stringify(assumptions)}::jsonb,
              ${JSON.stringify(result)}::jsonb, ${viewer.id})
      returning id
    `) as Array<{ id: string }>
    await audit(sql, viewer.id, 'create', 'scenario', rows[0]?.id ?? null, { name, ...assumptions })
    refresh()
    return { ok: t.manage.success.scenarioSaved }
  } catch (error) {
    return fail(error, t)
  }
}

export async function deleteScenarioAction(formData: FormData): Promise<void> {
  const g = await guard('ops')
  if (!g.ok) return
  const id = uuidOrNull(formData, 'id')
  if (!id) return
  try {
    const rows = (await g.sql`delete from public.scenarios where id = ${id} returning name`) as Array<{ name: string }>
    if (rows[0]) {
      await audit(g.sql, g.viewer.id, 'delete', 'scenario', id, { name: rows[0].name })
      refresh()
    }
  } catch {
    // Abaikan.
  }
}

/* -------------------------------------------------------------------------- */
/* Proyek                                                                      */
/* -------------------------------------------------------------------------- */

const PROJECT_STATUSES = ['planning', 'active', 'on_hold', 'completed'] as const

export async function saveProjectAction(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const g = await guard('ops')
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const fl = t.manage.fieldLabels
  const errors = t.manage.errors

  const id = uuidOrNull(formData, 'id')
  const code = text(formData, 'code', 40)
  const name = text(formData, 'name', 160)
  const description = text(formData, 'description', 2000)
  const owner = text(formData, 'owner', 120)
  const status = text(formData, 'status', 20)
  const startDate = text(formData, 'startDate', 10)
  const targetDate = text(formData, 'targetDate', 10)
  const budget = numberOf(formData, 'budget')
  const productId = uuidOrNull(formData, 'productId')
  const locationId = uuidOrNull(formData, 'locationId')

  if (!code) return { error: errors.required.replace('{field}', fl.code) }
  if (!name) return { error: errors.required.replace('{field}', fl.name) }
  if (!(PROJECT_STATUSES as readonly string[]).includes(status)) {
    return { error: errors.invalidValue.replace('{field}', fl.status) }
  }
  if (startDate && (!DATE_RE.test(startDate) || Number.isNaN(Date.parse(startDate)))) {
    return { error: errors.invalidValue.replace('{field}', fl.startDate) }
  }
  if (targetDate && (!DATE_RE.test(targetDate) || Number.isNaN(Date.parse(targetDate)))) {
    return { error: errors.invalidValue.replace('{field}', fl.targetDate) }
  }
  if (startDate && targetDate && targetDate < startDate) {
    return { error: errors.invalidValue.replace('{field}', fl.targetDate) }
  }
  if (budget !== null && (budget < 0 || budget > 1e15)) {
    return { error: errors.invalidNumber.replace('{field}', fl.budget) }
  }

  const start = startDate || null
  const target = targetDate || null
  const budgetValue = budget === null ? null : budget

  try {
    let savedId = id
    if (id) {
      const rows = (await sql`
        update public.projects
        set code = ${code}, name = ${name}, description = ${description}, owner = ${owner},
            status = ${status}, start_date = ${start}, target_date = ${target}, budget = ${budgetValue},
            product_id = ${productId}, location_id = ${locationId}, updated_at = now()
        where id = ${id}
        returning id
      `) as Array<{ id: string }>
      if (rows.length === 0) return { error: errors.notFound }
    } else {
      const rows = (await sql`
        insert into public.projects
          (code, name, description, owner, status, start_date, target_date, budget, product_id, location_id, created_by)
        values
          (${code}, ${name}, ${description}, ${owner}, ${status}, ${start}, ${target}, ${budgetValue},
           ${productId}, ${locationId}, ${viewer.id})
        returning id
      `) as Array<{ id: string }>
      savedId = rows[0]?.id ?? null
    }
    await audit(sql, viewer.id, id ? 'update' : 'create', 'project', savedId, { code, name, status })
    refresh()
    return { ok: t.manage.success.projectSaved }
  } catch (error) {
    return fail(error, t)
  }
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  const g = await guard('master')
  if (!g.ok) return
  const id = uuidOrNull(formData, 'id')
  if (!id) return
  try {
    const rows = (await g.sql`delete from public.projects where id = ${id} returning name`) as Array<{ name: string }>
    if (rows[0]) {
      await audit(g.sql, g.viewer.id, 'delete', 'project', id, { name: rows[0].name })
      refresh()
    }
  } catch {
    // Abaikan.
  }
}

/* -------------------------------------------------------------------------- */
/* Alert                                                                      */
/* -------------------------------------------------------------------------- */

export async function saveAlertAction(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const g = await guard('ops')
  if (!g.ok) return { error: g.error }
  const { t, sql, viewer } = g
  const fl = t.manage.fieldLabels
  const errors = t.manage.errors

  const type = text(formData, 'type', 30)
  const severity = text(formData, 'severity', 20)
  const title = text(formData, 'title', 200)
  const description = text(formData, 'description', 1000)
  const recommendedAction = text(formData, 'recommendedAction', 1000)
  const productId = uuidOrNull(formData, 'productId')
  const locationId = uuidOrNull(formData, 'locationId')

  if (!(ALERT_TYPES as readonly string[]).includes(type)) {
    return { error: errors.invalidValue.replace('{field}', fl.type) }
  }
  if (!(ALERT_SEVERITIES as readonly string[]).includes(severity)) {
    return { error: errors.invalidValue.replace('{field}', fl.severity) }
  }
  if (!title) return { error: errors.required.replace('{field}', fl.title) }

  try {
    const rows = (await sql`
      insert into public.alerts (product_id, location_id, type, severity, status, title, description, recommended_action)
      values (${productId}, ${locationId}, ${type}, ${severity}, 'open', ${title}, ${description}, ${recommendedAction})
      returning id
    `) as Array<{ id: string }>
    await audit(sql, viewer.id, 'create', 'alert', rows[0]?.id ?? null, { type, severity, title })
    refresh()
    return { ok: t.manage.success.alertCreated }
  } catch (error) {
    return fail(error, t)
  }
}

export async function setAlertStatusAction(formData: FormData): Promise<void> {
  const g = await guard('ops')
  if (!g.ok) return
  const id = uuidOrNull(formData, 'id')
  const status = text(formData, 'status', 20)
  if (!id || !(ALERT_STATUSES as readonly string[]).includes(status)) return
  try {
    const rows = (await g.sql`
      update public.alerts set status = ${status}::public.alert_status where id = ${id} returning title
    `) as Array<{ title: string }>
    if (rows[0]) {
      await audit(g.sql, g.viewer.id, 'update_status', 'alert', id, { status, title: rows[0].title })
      refresh()
    }
  } catch {
    // Abaikan.
  }
}
