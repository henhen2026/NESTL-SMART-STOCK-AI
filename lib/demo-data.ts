import type {
  AlertItem,
  DashboardData,
  DataSourceItem,
  Driver,
  ForecastPoint,
  InventoryRecord,
  InventoryStatus,
  Kpi,
  ModelMetric,
  SkuForecast,
} from '@/lib/types'
import { clamp, formatNumber, formatPct, formatRupiahCompact, formatWeekLabel } from '@/lib/format'
import type { Locale } from '@/lib/i18n/config'
import { getDictionary, type Dictionary } from '@/lib/i18n/dictionaries'
import { interpolate } from '@/lib/i18n/format'
import { classifyInventory, computeSuggestedOrder, daysOfCover, simulateScenario } from '@/lib/simulation'

/**
 * Dataset DEMO yang deterministik (tidak memakai Math.random / Date.now) sehingga
 * hasil render server dan klien selalu identik. Semua angka adalah sintetis.
 */

export const DEMO_SNAPSHOT_DATE = '2026-12-14'
const SERIES_START = '2026-09-28'
const ACTUAL_WEEKS = 12
const FORECAST_WEEKS = 8
const TOTAL_WEEKS = ACTUAL_WEEKS + FORECAST_WEEKS

type DemoProduct = {
  id: string
  sku: string
  name: string
  brand: string
  category: string
  caseSize: number
  shelfLifeDays: number
  unitCost: number
  baseWeekly: number
  growth: number
  season: number
  noise: number
  mape: number
  bias: number
  phase: number
}

const PRODUCTS: DemoProduct[] = [
  { id: '10000000-0000-4000-8000-000000000001', sku: 'MILO-3IN1-20S', name: 'Milo 3in1 20 Sachet', brand: 'Milo', category: 'Susu & Minuman', caseSize: 12, shelfLifeDays: 270, unitCost: 185000, baseWeekly: 11800, growth: 0.011, season: 0.07, noise: 0.045, mape: 0.091, bias: 1.8, phase: 0.4 },
  { id: '10000000-0000-4000-8000-000000000002', sku: 'DANCOW-FG-800G', name: 'Dancow Fortigrow 800g', brand: 'Dancow', category: 'Susu Pertumbuhan', caseSize: 6, shelfLifeDays: 540, unitCost: 315000, baseWeekly: 7400, growth: 0.008, season: 0.05, noise: 0.038, mape: 0.104, bias: -1.2, phase: 1.3 },
  { id: '10000000-0000-4000-8000-000000000003', sku: 'NESCAFE-CL-200G', name: 'Nescafé Classic 200g', brand: 'Nescafé', category: 'Kopi', caseSize: 12, shelfLifeDays: 540, unitCost: 142000, baseWeekly: 9400, growth: 0.014, season: 0.06, noise: 0.05, mape: 0.112, bias: 2.6, phase: 2.1 },
  { id: '10000000-0000-4000-8000-000000000004', sku: 'KITKAT-4F-35G', name: 'KitKat 4 Finger 35g', brand: 'KitKat', category: 'Cokelat & Snack', caseSize: 24, shelfLifeDays: 300, unitCost: 98000, baseWeekly: 6800, growth: 0.006, season: 0.16, noise: 0.07, mape: 0.128, bias: -2.9, phase: 0.9 },
  { id: '10000000-0000-4000-8000-000000000005', sku: 'CERELAC-BR-120G', name: 'Cerelac Berries 120g', brand: 'Cerelac', category: 'Makanan Bayi', caseSize: 12, shelfLifeDays: 365, unitCost: 126000, baseWeekly: 3100, growth: 0.01, season: 0.04, noise: 0.042, mape: 0.094, bias: 0.7, phase: 1.7 },
  { id: '10000000-0000-4000-8000-000000000006', sku: 'BEAR-MURNI-189ML', name: 'Bear Brand Murni 189ml', brand: 'Bear Brand', category: 'Susu Cair', caseSize: 24, shelfLifeDays: 180, unitCost: 112000, baseWeekly: 6200, growth: 0.009, season: 0.08, noise: 0.055, mape: 0.107, bias: 1.1, phase: 2.8 },
  { id: '10000000-0000-4000-8000-000000000007', sku: 'MAGGI-KL-10S', name: 'Maggi Kaldu Ayam 10 Sachet', brand: 'Maggi', category: 'Kuliner', caseSize: 24, shelfLifeDays: 365, unitCost: 76000, baseWeekly: 8600, growth: 0.012, season: 0.09, noise: 0.048, mape: 0.098, bias: -0.6, phase: 0.2 },
  { id: '10000000-0000-4000-8000-000000000008', sku: 'PURELIFE-600ML', name: 'Pure Life 600ml', brand: 'Pure Life', category: 'Air Minum', caseSize: 24, shelfLifeDays: 365, unitCost: 54000, baseWeekly: 4900, growth: 0.007, season: 0.05, noise: 0.04, mape: 0.118, bias: 1.5, phase: 3.3 },
]

type DemoLocation = {
  id: string
  code: string
  name: string
  type: string
  city: string
  region: string
  leadTimeDays: number
}

const LOCATIONS: Record<string, DemoLocation> = {
  'DC-CIKUPA': { id: '20000000-0000-4000-8000-000000000001', code: 'DC-CIKUPA', name: 'DC Cikupa', type: 'dc', city: 'Tangerang', region: 'Banten', leadTimeDays: 3 },
  'DC-RUNGKUT': { id: '20000000-0000-4000-8000-000000000002', code: 'DC-RUNGKUT', name: 'DC Rungkut', type: 'dc', city: 'Surabaya', region: 'Jawa Timur', leadTimeDays: 5 },
  'DC-MEDAN': { id: '20000000-0000-4000-8000-000000000003', code: 'DC-MEDAN', name: 'DC Medan', type: 'dc', city: 'Medan', region: 'Sumatera Utara', leadTimeDays: 7 },
  'PLANT-KEJAYAN': { id: '20000000-0000-4000-8000-000000000004', code: 'PLANT-KEJAYAN', name: 'Pabrik Kejayan', type: 'plant', city: 'Pasuruan', region: 'Jawa Timur', leadTimeDays: 2 },
}

/** [sku, lokasi, onHand, inTransit, avgDailyDemand, safetyStock, reorderPoint, leadTimeDays] */
const INVENTORY_TUPLES: Array<[string, string, number, number, number, number, number, number]> = [
  ['MILO-3IN1-20S', 'DC-CIKUPA', 4200, 1200, 95, 950, 1600, 3],
  ['MILO-3IN1-20S', 'DC-RUNGKUT', 1350, 600, 68, 750, 1150, 5],
  ['MILO-3IN1-20S', 'DC-MEDAN', 450, 0, 40, 520, 800, 7],
  ['MILO-3IN1-20S', 'PLANT-KEJAYAN', 7800, 0, 60, 300, 500, 2],
  ['DANCOW-FG-800G', 'DC-CIKUPA', 2100, 900, 58, 620, 1050, 3],
  ['DANCOW-FG-800G', 'DC-RUNGKUT', 760, 300, 44, 480, 800, 5],
  ['DANCOW-FG-800G', 'DC-MEDAN', 1500, 0, 30, 330, 560, 7],
  ['DANCOW-FG-800G', 'PLANT-KEJAYAN', 1200, 0, 20, 180, 300, 2],
  ['NESCAFE-CL-200G', 'DC-CIKUPA', 3300, 800, 72, 720, 1200, 3],
  ['NESCAFE-CL-200G', 'DC-RUNGKUT', 1900, 500, 55, 560, 950, 5],
  ['NESCAFE-CL-200G', 'DC-MEDAN', 410, 250, 28, 290, 480, 7],
  ['NESCAFE-CL-200G', 'PLANT-KEJAYAN', 5200, 0, 48, 400, 700, 2],
  ['KITKAT-4F-35G', 'DC-CIKUPA', 880, 500, 46, 420, 700, 3],
  ['KITKAT-4F-35G', 'DC-RUNGKUT', 2400, 0, 35, 340, 560, 5],
  ['KITKAT-4F-35G', 'DC-MEDAN', 1400, 300, 26, 250, 420, 7],
  ['KITKAT-4F-35G', 'PLANT-KEJAYAN', 900, 0, 14, 130, 220, 2],
  ['CERELAC-BR-120G', 'DC-CIKUPA', 1150, 300, 24, 230, 380, 3],
  ['CERELAC-BR-120G', 'DC-RUNGKUT', 280, 0, 19, 190, 320, 5],
  ['CERELAC-BR-120G', 'DC-MEDAN', 260, 100, 12, 120, 200, 7],
  ['CERELAC-BR-120G', 'PLANT-KEJAYAN', 1900, 0, 10, 90, 150, 2],
  ['BEAR-MURNI-189ML', 'DC-CIKUPA', 600, 400, 52, 470, 800, 3],
  ['BEAR-MURNI-189ML', 'DC-RUNGKUT', 2200, 600, 48, 450, 780, 5],
  ['BEAR-MURNI-189ML', 'DC-MEDAN', 380, 0, 22, 210, 350, 7],
  ['BEAR-MURNI-189ML', 'PLANT-KEJAYAN', 2500, 0, 18, 160, 260, 2],
  ['MAGGI-KL-10S', 'DC-CIKUPA', 2900, 700, 63, 600, 1000, 3],
  ['MAGGI-KL-10S', 'DC-RUNGKUT', 1600, 400, 50, 480, 800, 5],
  ['MAGGI-KL-10S', 'DC-MEDAN', 170, 180, 21, 210, 350, 7],
  ['MAGGI-KL-10S', 'PLANT-KEJAYAN', 3100, 0, 30, 280, 450, 2],
  ['PURELIFE-600ML', 'DC-CIKUPA', 1700, 300, 40, 360, 600, 3],
  ['PURELIFE-600ML', 'DC-RUNGKUT', 900, 0, 33, 320, 520, 5],
  ['PURELIFE-600ML', 'DC-MEDAN', 240, 120, 18, 170, 280, 7],
  ['PURELIFE-600ML', 'PLANT-KEJAYAN', 4200, 0, 25, 200, 330, 2],
]

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function isoWeekDate(index: number): string {
  const date = new Date(`${SERIES_START}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + index * 7)
  return date.toISOString().slice(0, 10)
}

function isPromoWeek(index: number): boolean {
  return index === 6 || index === 12 || index === 16
}

function seasonalFactor(product: DemoProduct, index: number): number {
  let factor = 1 + product.season * Math.sin((index / 52) * Math.PI * 2 + product.phase * 0.5)
  if (index >= 11 && index <= 14) factor += 0.11 + (index === 12 || index === 13 ? 0.05 : 0) // Natal & Tahun Baru
  if (index === 16 || index === 17) factor += 0.055 // back-to-school
  if (index === 9) factor += 0.03 // promo Oktober
  return factor
}

function buildProductSeries(product: DemoProduct, productIndex: number, locale: Locale): ForecastPoint[] {
  const rand = mulberry32(1337 + productIndex * 97)
  const points: ForecastPoint[] = []
  for (let i = 0; i < TOTAL_WEEKS; i += 1) {
    const week = isoWeekDate(i)
    const promo = isPromoWeek(i)
    const trend = 1 + product.growth * i
    const base = product.baseWeekly * trend * seasonalFactor(product, i) * (promo ? 1.09 : 1)
    if (i < ACTUAL_WEEKS) {
      const noise = 1 + (rand() - 0.5) * 2 * product.noise
      points.push({
        week,
        label: formatWeekLabel(week, locale),
        actual: Math.round(base * noise),
        p10: null,
        p50: null,
        p90: null,
        promo,
      })
    } else {
      const horizon = i - ACTUAL_WEEKS + 1
      const p50 = base * (1 + horizon * 0.004)
      const band = 0.085 + horizon * 0.021
      points.push({
        week,
        label: formatWeekLabel(week, locale),
        actual: null,
        p10: Math.round(p50 * (1 - band)),
        p50: Math.round(p50),
        p90: Math.round(p50 * (1 + band * 1.08)),
        promo,
      })
    }
  }
  return points
}

function buildSkuForecasts(t: Dictionary, locale: Locale): SkuForecast[] {
  const d = t.demo
  return PRODUCTS.map((product, index) => {
    const series = buildProductSeries(product, index, locale)
    const confidence: SkuForecast['confidence'] = product.mape < 0.105 ? 'high' : product.mape < 0.125 ? 'medium' : 'low'
    return {
      skuId: product.id,
      sku: product.sku,
      name: d.productNames[product.sku as keyof typeof d.productNames] ?? product.name,
      brand: product.brand,
      category: d.categories[product.category as keyof typeof d.categories] ?? product.category,
      locationName: d.skuLocationSuffix,
      series,
      drivers: [
        { factor: index % 2 === 0 ? d.drivers.yearEndPromo : d.drivers.yearEndSeason, impact: index % 2 === 0 ? '+12%' : '+9%' },
        { factor: d.drivers.trend4w, impact: index % 3 === 0 ? '+6%' : '+3%' },
        { factor: index === 3 ? d.drivers.promoElasticity : d.drivers.priceDiscount, impact: index === 3 ? '+4%' : '-2%' },
        { factor: index === 5 ? d.drivers.backToSchool : d.drivers.calendarHoliday, impact: index === 5 ? '+5%' : '+2%' },
      ],
      modelVersion: d.modelVersion,
      mape: product.mape,
      wmape: product.mape + 0.006,
      bias: product.bias,
      confidence,
    }
  })
}

function buildPortfolioSeries(skuForecasts: SkuForecast[], locale: Locale): ForecastPoint[] {
  return Array.from({ length: TOTAL_WEEKS }, (_, i) => {
    let actual = 0
    let p10 = 0
    let p50 = 0
    let p90 = 0
    let hasActual = false
    let hasForecast = false
    for (const forecast of skuForecasts) {
      const point = forecast.series[i]
      if (!point) continue
      if (point.actual !== null) {
        actual += point.actual
        hasActual = true
      }
      if (point.p50 !== null && point.p10 !== null && point.p90 !== null) {
        p10 += point.p10
        p50 += point.p50
        p90 += point.p90
        hasForecast = true
      }
    }
    const week = isoWeekDate(i)
    return {
      week,
      label: formatWeekLabel(week, locale),
      actual: hasActual ? actual : null,
      p10: hasForecast ? p10 : null,
      p50: hasForecast ? p50 : null,
      p90: hasForecast ? p90 : null,
      promo: isPromoWeek(i),
    }
  })
}

function orderByForStatus(status: InventoryStatus): string | null {
  if (status === 'critical') return '2026-12-16'
  if (status === 'low') return '2026-12-18'
  return null
}

function rationaleFor(record: Omit<InventoryRecord, 'rationale'>, t: Dictionary, locale: Locale): string {
  const r = t.demo.rationale
  const values = {
    onHand: formatNumber(record.onHand, locale),
    safetyStock: formatNumber(record.safetyStock, locale),
    doh: formatNumber(record.daysOfCover, locale),
    leadTime: record.leadTimeDays,
    reorderPoint: formatNumber(record.reorderPoint, locale),
    inTransit: formatNumber(record.inTransit, locale),
    date: r.orderByDate,
  }
  if (record.status === 'critical') return interpolate(r.critical, values)
  if (record.status === 'low') return interpolate(record.orderByDate ? r.lowDate : r.lowNoDate, values)
  if (record.status === 'overstock') return interpolate(r.overstock, values)
  return interpolate(r.healthy, values)
}

function buildInventory(t: Dictionary, locale: Locale): InventoryRecord[] {
  return INVENTORY_TUPLES.map((tuple) => {
    const [sku, locCode, onHand, inTransit, avgDailyDemand, safetyStock, reorderPoint, leadTimeDays] = tuple
    const product = PRODUCTS.find((p) => p.sku === sku)!
    const location = LOCATIONS[locCode]
    const status = classifyInventory({ onHand, inTransit, avgDailyDemand, safetyStock, reorderPoint, leadTimeDays })
    const serviceLevel = status === 'critical' ? 97 : 95
    const order = status === 'overstock' || status === 'healthy' ? { qty: 0 } : computeSuggestedOrder({ onHand, inTransit, avgDailyDemand, leadTimeDays, caseSize: product.caseSize, unitCost: product.unitCost }, serviceLevel)
    const base: Omit<InventoryRecord, 'rationale'> = {
      id: `${product.id}::${location.id}`,
      productId: product.id,
      sku: product.sku,
      name: t.demo.productNames[product.sku as keyof typeof t.demo.productNames] ?? product.name,
      brand: product.brand,
      category: t.demo.categories[product.category as keyof typeof t.demo.categories] ?? product.category,
      caseSize: product.caseSize,
      shelfLifeDays: product.shelfLifeDays,
      unitCost: product.unitCost,
      locationId: location.id,
      locationCode: location.code,
      locationName: t.demo.locationNames[location.code as keyof typeof t.demo.locationNames] ?? location.name,
      locationType: location.type,
      city: location.city,
      region: t.demo.regions[location.region as keyof typeof t.demo.regions] ?? location.region,
      onHand,
      inTransit,
      avgDailyDemand,
      safetyStock,
      reorderPoint,
      leadTimeDays,
      daysOfCover: Math.round(daysOfCover(onHand, avgDailyDemand) * 10) / 10,
      status,
      suggestedOrder: order.qty,
      orderByDate: order.qty > 0 ? orderByForStatus(status) : null,
      snapshotDate: DEMO_SNAPSHOT_DATE,
    }
    return { ...base, rationale: rationaleFor(base, t, locale) }
  })
}

const STATUS_ORDER: Record<InventoryStatus, number> = { critical: 0, low: 1, overstock: 2, healthy: 3 }

function buildAlerts(t: Dictionary): AlertItem[] {
  const createdAt = '2026-12-15T07:30:00.000Z'
  const names = t.demo.productNames
  const bases: Array<Omit<AlertItem, 'title' | 'description' | 'recommendedAction'>> = [
    { id: 'alert-001', type: 'stockout_risk', severity: 'critical', status: 'open', sku: 'MILO-3IN1-20S', skuName: names['MILO-3IN1-20S'], location: 'DC Medan', createdAt },
    { id: 'alert-002', type: 'stockout_risk', severity: 'critical', status: 'open', sku: 'MAGGI-KL-10S', skuName: names['MAGGI-KL-10S'], location: 'DC Medan', createdAt },
    { id: 'alert-003', type: 'overstock', severity: 'high', status: 'open', sku: 'KITKAT-4F-35G', skuName: names['KITKAT-4F-35G'], location: 'DC Rungkut', createdAt },
    { id: 'alert-004', type: 'expiry_risk', severity: 'high', status: 'open', sku: 'BEAR-MURNI-189ML', skuName: names['BEAR-MURNI-189ML'], location: 'DC Cikupa', createdAt },
    { id: 'alert-005', type: 'forecast_bias', severity: 'medium', status: 'open', sku: 'NESCAFE-CL-200G', skuName: names['NESCAFE-CL-200G'], location: 'DC Rungkut', createdAt },
    { id: 'alert-006', type: 'data_quality', severity: 'medium', status: 'open', sku: '—', skuName: t.demo.liveCrossSku, location: 'Modern Trade', createdAt },
  ]
  return bases.map((base, index) => ({
    ...base,
    title: t.demo.alerts[index]?.title ?? '',
    description: t.demo.alerts[index]?.description ?? '',
    recommendedAction: t.demo.alerts[index]?.action ?? '',
  }))
}

const DATA_SOURCE_BASE: Array<Pick<DataSourceItem, 'kind' | 'status' | 'lastSyncedAt'>> = [
  { kind: 'ERP', status: 'connected', lastSyncedAt: '2026-12-15T06:00:00+07:00' },
  { kind: 'WMS', status: 'connected', lastSyncedAt: '2026-12-15T05:30:00+07:00' },
  { kind: 'File / API', status: 'pending', lastSyncedAt: '2026-12-10T09:00:00+07:00' },
  { kind: 'POS', status: 'degraded', lastSyncedAt: '2026-12-12T23:00:00+07:00' },
]

function buildDataSources(t: Dictionary): DataSourceItem[] {
  return DATA_SOURCE_BASE.map((base, index) => ({
    ...base,
    name: t.demo.sources[index]?.name ?? '',
    freshnessSla: t.demo.sources[index]?.sla ?? '',
    notes: t.demo.sources[index]?.notes ?? '',
  }))
}

function buildModelMetrics(t: Dictionary): ModelMetric[] {
  const n = t.demo.modelNames
  return [
    { model: n.baseline, wmape: 0.164, bias: 4.8, pinball: 0.171, note: t.demo.modelNotes[0] },
    { model: n.ets, wmape: 0.141, bias: 3.1, pinball: 0.148, note: t.demo.modelNotes[1] },
    { model: n.gbm, wmape: 0.118, bias: 1.6, pinball: 0.121, note: t.demo.modelNotes[2] },
    { model: n.ensemble, wmape: 0.1065, bias: 0.9, pinball: 0.108, note: t.demo.modelNotes[3] },
  ]
}

const demoCache: Partial<Record<Locale, DashboardData>> = {}

export function buildDemoDashboard(locale: Locale = 'id'): DashboardData {
  const cached = demoCache[locale]
  if (cached) return cached
  const t = getDictionary(locale)
  const d = t.demo

  const inventory = buildInventory(t, locale)
  const skuForecasts = buildSkuForecasts(t, locale)
  const portfolioSeries = buildPortfolioSeries(skuForecasts, locale)
  const alerts = buildAlerts(t)
  const recommendations = [...inventory]
    .filter((item) => item.suggestedOrder > 0 || item.status === 'overstock')
    .sort((a, b) => {
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
      if (statusDiff !== 0) return statusDiff
      return b.suggestedOrder * b.unitCost - a.suggestedOrder * a.unitCost
    })
    .slice(0, 6)

  const countByStatus: Record<InventoryStatus, number> = { critical: 0, low: 0, healthy: 0, overstock: 0 }
  const valueByStatus: Record<InventoryStatus, number> = { critical: 0, low: 0, healthy: 0, overstock: 0 }
  let totalValue = 0
  for (const row of inventory) {
    countByStatus[row.status] += 1
    const value = row.onHand * row.unitCost
    valueByStatus[row.status] += value
    totalValue += value
  }

  // Projected fill rate 28 hari: stok tersedia (on-hand + in-transit) dibanding kebutuhan 28 hari.
  let weightedCoverage = 0
  let totalNeedValue = 0
  for (const row of inventory) {
    const need = Math.max(row.avgDailyDemand * 28, 1)
    const coverage = clamp((row.onHand + row.inTransit) / need, 0, 1)
    const needValue = need * row.unitCost
    weightedCoverage += coverage * needValue
    totalNeedValue += needValue
  }
  const fillRate = totalNeedValue > 0 ? (weightedCoverage / totalNeedValue) * 100 : 0

  const avgMape = skuForecasts.reduce((sum, item) => sum + item.mape, 0) / Math.max(skuForecasts.length, 1)
  const accuracy = (1 - avgMape) * 100
  const risky = countByStatus.critical + countByStatus.low

  const riskyHint = interpolate(d.kpi.riskyHint, {
    critical: countByStatus.critical,
    low: countByStatus.low,
    overstock: countByStatus.overstock,
  })
  const kpis: Kpi[] = [
    {
      id: 'accuracy',
      label: d.kpi.accuracyLabel,
      value: formatPct(accuracy, 1, locale),
      unit: '',
      delta: d.kpi.accuracyDelta,
      trend: 'up',
      positive: true,
      hint: d.kpi.accuracyHint,
    },
    {
      id: 'fill-rate',
      label: d.kpi.fillRateLabel,
      value: formatPct(fillRate, 1, locale),
      unit: '',
      delta: d.kpi.fillRateDelta,
      trend: 'up',
      positive: true,
      hint: d.kpi.fillRateHint,
    },
    {
      id: 'inventory-value',
      label: d.kpi.inventoryValueLabel,
      value: formatRupiahCompact(totalValue, locale),
      unit: '',
      delta: d.kpi.inventoryValueDelta,
      trend: 'down',
      positive: true,
      hint: d.kpi.inventoryValueHint,
    },
    {
      id: 'risky',
      label: d.kpi.riskyLabel,
      value: formatNumber(risky, locale),
      unit: d.kpi.riskyUnit,
      delta: d.kpi.riskyDelta,
      trend: 'down',
      positive: true,
      hint: riskyHint,
    },
  ]

  const built: DashboardData = {
    source: 'demo',
    isDemo: true,
    snapshotDate: DEMO_SNAPSHOT_DATE,
    kpis,
    inventory,
    recommendations,
    portfolioSeries,
    portfolioDrivers: d.portfolioDrivers.map((driver) => ({ ...driver })),
    skuForecasts,
    alerts,
    dataSources: buildDataSources(t),
    countByStatus,
    valueByStatus,
    modelMetrics: buildModelMetrics(t),
  }
  demoCache[locale] = built
  return built
}

/** Data contoh untuk tampilan forecast di landing page dan halaman masuk (bukan data operasional). */
export function buildLandingPreviewSeries(locale: Locale = 'id'): ForecastPoint[] {
  return buildProductSeries(PRODUCTS[0], 0, locale)
}

export function buildLandingBaseline(): { base: Parameters<typeof simulateScenario>[0]; input: Parameters<typeof simulateScenario>[1] } {
  return {
    base: { onHand: 450, inTransit: 0, avgDailyDemand: 40, leadTimeDays: 7, caseSize: 12, unitCost: 185000 },
    input: { promoUpliftPct: 15, demandChangePct: 5, leadTimeDeltaDays: 0, serviceLevelPct: 97 },
  }
}
