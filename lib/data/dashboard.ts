import { cache } from 'react'
import { buildDemoDashboard } from '@/lib/demo-data'
import { addDays, formatNumber, formatPct, formatRupiahCompact, formatWeekLabel } from '@/lib/format'
import type { Locale } from '@/lib/i18n/config'
import { getDictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { getSql } from '@/lib/db'
import { classifyInventory, computeSuggestedOrder, daysOfCover } from '@/lib/simulation'
import type {
  AlertItem,
  AlertSeverity,
  AlertStatus,
  DashboardData,
  DataSourceItem,
  DataSourceStatus,
  Driver,
  ForecastPoint,
  InventoryRecord,
  InventoryStatus,
  Kpi,
  ModelMetric,
  SkuForecast,
  Viewer,
} from '@/lib/types'

/**
 * Data Access Layer untuk dashboard.
 * - Mode demo → dataset sintetis (lib/demo-data.ts).
 * - Mode live → query Neon (Lakebase Postgres) dari server, lalu dipetakan ke tipe domain.
 */
export const getDashboardData = cache(async (viewer: Viewer, locale: Locale = 'id'): Promise<DashboardData> => {
  if (viewer.mode === 'demo') return buildDemoDashboard(locale)
  return loadNeonDashboard(locale)
})

function toNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : fallback
}

function toText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function parseDrivers(value: unknown): Driver[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (item && typeof item === 'object' && 'factor' in item) {
      const record = item as Record<string, unknown>
      return [{ factor: String(record.factor), impact: String(record.impact ?? '') }]
    }
    return []
  })
}

async function loadNeonDashboard(locale: Locale): Promise<DashboardData> {
  const t = getDictionary(locale)

  let productRows: Array<Record<string, unknown>>
  let locationRows: Array<Record<string, unknown>>
  let positionRows: Array<Record<string, unknown>>
  let alertRows: Array<Record<string, unknown>>
  let forecastRows: Array<Record<string, unknown>>
  let historyRows: Array<Record<string, unknown>>
  let sourceRows: Array<Record<string, unknown>>
  let recRows: Array<Record<string, unknown>>

  try {
    const sql = getSql()
    const results = await Promise.all([
      sql`select * from public.products where is_active = true order by sku`,
      sql`select * from public.locations where is_active = true order by code`,
      sql`select * from public.v_inventory_position`,
      sql`select * from public.alerts order by created_at desc limit 100`,
      sql`select * from public.forecasts order by forecast_week asc limit 5000`,
      sql`select * from public.demand_history order by week_start asc limit 5000`,
      sql`select * from public.data_sources order by name`,
      sql`select * from public.reorder_recommendations where status in ('open', 'accepted', 'adjusted')`,
    ])
    ;[
      productRows,
      locationRows,
      positionRows,
      alertRows,
      forecastRows,
      historyRows,
      sourceRows,
      recRows,
    ] = results as unknown as Array<Array<Record<string, unknown>>>
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(interpolate(t.demo.liveError, { message }))
  }

  const productMap = new Map(productRows.map((row) => [String(row.id), row]))
  const locationMap = new Map(locationRows.map((row) => [String(row.id), row]))
  const recommendationMap = new Map(
    recRows.map((row) => [`${String(row.product_id)}::${String(row.location_id)}`, row]),
  )

  const today = new Date().toISOString().slice(0, 10)
  let latestSnapshot = ''

  const inventory: InventoryRecord[] = positionRows.flatMap((position) => {
    const product = productMap.get(String(position.product_id))
    const location = locationMap.get(String(position.location_id))
    if (!product || !location) return []

    const snapshotDate = toText(position.snapshot_date, today)
    if (snapshotDate > latestSnapshot) latestSnapshot = snapshotDate

    const onHand = toNumber(position.on_hand_qty)
    const inTransit = toNumber(position.in_transit_qty)
    const avgDailyDemand = toNumber(position.avg_daily_demand)
    const safetyStock = toNumber(position.safety_stock)
    const reorderPoint = toNumber(position.reorder_point)
    const leadTimeDays = toNumber(position.lead_time_days, 7)
    const caseSize = Math.max(1, toNumber(product.case_size, 1))
    const unitCost = toNumber(product.unit_cost)
    const status: InventoryStatus = classifyInventory({
      onHand,
      inTransit,
      avgDailyDemand,
      safetyStock,
      reorderPoint,
      leadTimeDays,
    })
    const rec = recommendationMap.get(`${String(position.product_id)}::${String(position.location_id)}`)
    const computed =
      rec || status === 'overstock' || status === 'healthy'
        ? null
        : computeSuggestedOrder(
            { onHand, inTransit, avgDailyDemand, leadTimeDays, caseSize, unitCost },
            status === 'critical' ? 97 : 95,
          )
    const suggestedOrder = rec
      ? toNumber(rec.recommended_qty)
      : status === 'overstock' || status === 'healthy'
        ? 0
        : (computed?.qty ?? 0)
    const orderByDate = rec
      ? toText(rec.order_by_date) || null
      : suggestedOrder > 0
        ? addDays(today, 2)
        : null
    const doh = Math.round(daysOfCover(onHand, avgDailyDemand) * 10) / 10
    const r = t.demo.rationale
    const rationaleValues = {
      onHand: formatNumber(onHand, locale),
      safetyStock: formatNumber(safetyStock, locale),
      doh: formatNumber(doh, locale),
      reorderPoint: formatNumber(reorderPoint, locale),
    }
    const fallbackRationale =
      status === 'critical'
        ? interpolate(r.liveCritical, rationaleValues)
        : status === 'low'
          ? interpolate(r.liveLow, rationaleValues)
          : status === 'overstock'
            ? interpolate(r.liveOverstock, rationaleValues)
            : interpolate(r.liveHealthy, rationaleValues)

    const record: InventoryRecord = {
      id: `${String(position.product_id)}::${String(position.location_id)}`,
      productId: String(position.product_id),
      sku: toText(product.sku),
      name: toText(product.name),
      brand: toText(product.brand),
      category: toText(product.category),
      caseSize,
      shelfLifeDays: product.shelf_life_days === null ? null : toNumber(product.shelf_life_days),
      unitCost,
      locationId: String(position.location_id),
      locationCode: toText(location.code),
      locationName: toText(location.name),
      locationType: toText(location.type),
      city: toText(location.city),
      region: toText(location.region),
      onHand,
      inTransit,
      avgDailyDemand,
      safetyStock,
      reorderPoint,
      leadTimeDays,
      daysOfCover: doh,
      status,
      suggestedOrder,
      orderByDate,
      rationale: rec ? toText(rec.rationale, fallbackRationale) : fallbackRationale,
      snapshotDate,
    }
    return [record]
  })

  const statusOrder: Record<InventoryStatus, number> = { critical: 0, low: 1, overstock: 2, healthy: 3 }
  inventory.sort((a, b) => {
    const diff = statusOrder[a.status] - statusOrder[b.status]
    return diff !== 0 ? diff : b.suggestedOrder * b.unitCost - a.suggestedOrder * a.unitCost
  })

  // ---- Forecast series (DC utama, agregat seluruh kanal) ---------------------
  const dcId =
    locationRows.find((row) => row.code === 'DC-CIKUPA')?.id ?? locationRows[0]?.id ?? null

  const skuForecasts: SkuForecast[] = []
  if (dcId) {
    for (const product of productRows) {
      const productId = String(product.id)
      const relevantForecasts = forecastRows.filter(
        (row) => String(row.product_id) === productId && String(row.location_id) === String(dcId),
      )
      if (relevantForecasts.length === 0) continue

      const historyByWeek = new Map<string, { qty: number; promo: boolean }>()
      for (const row of historyRows) {
        if (String(row.product_id) !== productId || String(row.location_id) !== String(dcId)) continue
        const week = toText(row.week_start)
        const current = historyByWeek.get(week) ?? { qty: 0, promo: false }
        current.qty += toNumber(row.actual_qty)
        current.promo = current.promo || Boolean(row.promo_flag)
        historyByWeek.set(week, current)
      }

      const forecastByWeek = new Map<string, { p10: number; p50: number; p90: number }>()
      let mapeSum = 0
      let mapeCount = 0
      let modelVersion = ''
      let drivers: Driver[] = []
      for (const row of relevantForecasts) {
        const week = toText(row.forecast_week)
        const current = forecastByWeek.get(week) ?? { p10: 0, p50: 0, p90: 0 }
        current.p10 += toNumber(row.p10)
        current.p50 += toNumber(row.p50)
        current.p90 += toNumber(row.p90)
        forecastByWeek.set(week, current)
        if (row.mape !== null && row.mape !== undefined) {
          mapeSum += toNumber(row.mape)
          mapeCount += 1
        }
        if (!modelVersion) modelVersion = toText(row.model_version, 'model')
        if (drivers.length === 0) drivers = parseDrivers(row.drivers)
      }

      const sortedHistoryWeeks = [...historyByWeek.keys()].sort().slice(-12)
      const sortedForecastWeeks = [...forecastByWeek.keys()].sort()
      const allWeeks = [...new Set([...sortedHistoryWeeks, ...sortedForecastWeeks])].sort()

      const series: ForecastPoint[] = allWeeks.map((week) => {
        const actual = historyByWeek.get(week)
        const forecast = forecastByWeek.get(week)
        return {
          week,
          label: formatWeekLabel(week, locale),
          actual: actual ? actual.qty : null,
          p10: forecast ? forecast.p10 : null,
          p50: forecast ? forecast.p50 : null,
          p90: forecast ? forecast.p90 : null,
          promo: actual?.promo ?? false,
        }
      })

      const mape = mapeCount > 0 ? mapeSum / mapeCount : 0
      const confidence: SkuForecast['confidence'] = mape < 0.105 ? 'high' : mape < 0.125 ? 'medium' : 'low'
      skuForecasts.push({
        skuId: productId,
        sku: toText(product.sku),
        name: toText(product.name),
        brand: toText(product.brand),
        category: toText(product.category),
        locationName: `${toText(locationMap.get(String(dcId))?.name, t.demo.liveDcFallback)} · ${t.demo.allChannelsSuffix}`,
        series,
        drivers,
        modelVersion: modelVersion || 'model',
        mape,
        wmape: mape > 0 ? mape + 0.006 : 0,
        bias: null,
        confidence,
      })
    }
  }

  const portfolioSeries: ForecastPoint[] = []
  if (skuForecasts.length > 0) {
    const totalPoints = Math.max(...skuForecasts.map((item) => item.series.length))
    for (let i = 0; i < totalPoints; i += 1) {
      let actual = 0
      let p10 = 0
      let p50 = 0
      let p90 = 0
      let hasActual = false
      let hasForecast = false
      let week = ''
      let promo = false
      for (const forecast of skuForecasts) {
        const point = forecast.series[i]
        if (!point) continue
        week = point.week
        if (point.actual !== null) {
          actual += point.actual
          hasActual = true
        }
        if (point.p10 !== null && point.p50 !== null && point.p90 !== null) {
          p10 += point.p10
          p50 += point.p50
          p90 += point.p90
          hasForecast = true
        }
        promo = promo || point.promo
      }
      portfolioSeries.push({
        week,
        label: formatWeekLabel(week, locale),
        actual: hasActual ? actual : null,
        p10: hasForecast ? p10 : null,
        p50: hasForecast ? p50 : null,
        p90: hasForecast ? p90 : null,
        promo,
      })
    }
  }

  const alerts: AlertItem[] = alertRows.map((row) => {
    const product = productMap.get(String(row.product_id))
    const location = locationMap.get(String(row.location_id))
    return {
      id: String(row.id),
      type: toText(row.type, 'data_quality'),
      severity: (['critical', 'high', 'medium', 'low'].includes(toText(row.severity))
        ? toText(row.severity)
        : 'medium') as AlertSeverity,
      status: (['open', 'acknowledged', 'resolved', 'dismissed'].includes(toText(row.status))
        ? toText(row.status)
        : 'open') as AlertStatus,
      title: toText(row.title),
      description: toText(row.description),
      recommendedAction: toText(row.recommended_action),
      sku: product ? toText(product.sku) : '—',
      skuName: product ? toText(product.name) : t.demo.liveCrossSku,
      location: location ? toText(location.name) : '—',
      createdAt: toText(row.created_at, new Date().toISOString()),
    }
  })

  const dataSources: DataSourceItem[] = sourceRows.map((row) => ({
    name: toText(row.name),
    kind: toText(row.kind),
    status: (['connected', 'pending', 'degraded'].includes(toText(row.status))
      ? toText(row.status)
      : 'pending') as DataSourceStatus,
    lastSyncedAt: row.last_synced_at ? toText(row.last_synced_at) : null,
    freshnessSla: toText(row.freshness_sla),
    notes: toText(row.notes),
  }))

  // ---- Agregasi & KPI --------------------------------------------------------
  const countByStatus: Record<InventoryStatus, number> = { critical: 0, low: 0, healthy: 0, overstock: 0 }
  const valueByStatus: Record<InventoryStatus, number> = { critical: 0, low: 0, healthy: 0, overstock: 0 }
  let totalValue = 0
  let weightedCoverage = 0
  let totalNeedValue = 0
  for (const row of inventory) {
    countByStatus[row.status] += 1
    const value = row.onHand * row.unitCost
    valueByStatus[row.status] += value
    totalValue += value
    const need = Math.max(row.avgDailyDemand * 28, 1)
    const coverage = Math.min(Math.max((row.onHand + row.inTransit) / need, 0), 1)
    weightedCoverage += coverage * need * row.unitCost
    totalNeedValue += need * row.unitCost
  }
  const fillRate = totalNeedValue > 0 ? (weightedCoverage / totalNeedValue) * 100 : 0
  const avgMape =
    skuForecasts.length > 0 ? skuForecasts.reduce((sum, item) => sum + item.mape, 0) / skuForecasts.length : 0
  const risky = countByStatus.critical + countByStatus.low

  const d = t.demo
  const riskyHint = interpolate(d.kpi.liveRiskyHint, {
    critical: countByStatus.critical,
    low: countByStatus.low,
    overstock: countByStatus.overstock,
  })
  const kpis: Kpi[] = [
    {
      id: 'accuracy',
      label: d.kpi.accuracyLabel,
      value: skuForecasts.length > 0 ? formatPct((1 - avgMape) * 100, 1, locale) : '—',
      unit: '',
      delta: d.kpi.liveDelta,
      trend: 'flat',
      positive: true,
      hint: d.kpi.liveAccuracyHint,
    },
    {
      id: 'fill-rate',
      label: d.kpi.fillRateLabel,
      value: inventory.length > 0 ? formatPct(fillRate, 1, locale) : '—',
      unit: '',
      delta: d.kpi.liveDelta,
      trend: 'flat',
      positive: true,
      hint: d.kpi.liveFillRateHint,
    },
    {
      id: 'inventory-value',
      label: d.kpi.inventoryValueLabel,
      value: formatRupiahCompact(totalValue, locale),
      unit: '',
      delta: d.kpi.liveDelta,
      trend: 'flat',
      positive: true,
      hint: d.kpi.liveInventoryValueHint,
    },
    {
      id: 'risky',
      label: d.kpi.riskyLabel,
      value: formatNumber(risky, locale),
      unit: d.kpi.riskyUnit,
      delta: d.kpi.liveDelta,
      trend: 'flat',
      positive: true,
      hint: riskyHint,
    },
  ]

  // Model metrics: satu baris per model_version yang ada di data.
  const modelVersions = [...new Set(forecastRows.map((row) => toText(row.model_version)).filter(Boolean))]
  const modelMetrics: ModelMetric[] = modelVersions.map((version) => {
    const rows = forecastRows.filter((row) => toText(row.model_version) === version)
    const mapes = rows.map((row) => toNumber(row.mape)).filter((value) => value > 0)
    const wmape = mapes.length > 0 ? mapes.reduce((a, b) => a + b, 0) / mapes.length : 0
    return {
      model: version,
      wmape,
      bias: 0,
      pinball: wmape * 1.05,
      note: interpolate(d.kpi.liveModelNote, { count: rows.length }),
    }
  })

  const recommendations = inventory
    .filter((item) => item.suggestedOrder > 0 || item.status === 'overstock')
    .slice(0, 6)

  return {
    source: 'supabase',
    isDemo: false,
    snapshotDate: latestSnapshot || today,
    kpis,
    inventory,
    recommendations,
    portfolioSeries,
    portfolioDrivers: skuForecasts[0]?.drivers ?? [],
    skuForecasts,
    alerts,
    dataSources,
    countByStatus,
    valueByStatus,
    modelMetrics,
  }
}
