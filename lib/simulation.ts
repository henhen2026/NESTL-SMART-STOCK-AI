import type { InventoryStatus } from '@/lib/types'
import { clamp } from '@/lib/format'

const CV = 0.32 // koefisien variasi demand harian (asumsi)
const REVIEW_PERIOD_DAYS = 14

/** Kuantil distribusi normal standar untuk service level umum (interpolasi linear). */
const Z_TABLE: Array<[number, number]> = [
  [0.5, 0],
  [0.8, 0.8416],
  [0.85, 1.0364],
  [0.9, 1.2816],
  [0.92, 1.4051],
  [0.94, 1.5548],
  [0.95, 1.6449],
  [0.96, 1.7507],
  [0.97, 1.8808],
  [0.98, 2.0537],
  [0.99, 2.3263],
  [0.995, 2.5758],
  [0.999, 3.0902],
]

export function zForServiceLevel(serviceLevel: number): number {
  const sl = clamp(serviceLevel, 0.5, 0.999)
  for (let i = 1; i < Z_TABLE.length; i += 1) {
    const [x1, z1] = Z_TABLE[i]
    const [x0, z0] = Z_TABLE[i - 1]
    if (sl <= x1) {
      const ratio = (sl - x0) / (x1 - x0)
      return z0 + ratio * (z1 - z0)
    }
  }
  return Z_TABLE[Z_TABLE.length - 1][1]
}

/** Aproksimasi CDF normal standar (Abramowitz & Stegun 26.2.17). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp(-z * z * 0.5)
  const p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

export function daysOfCover(onHand: number, avgDailyDemand: number): number {
  if (avgDailyDemand <= 0) return onHand > 0 ? 999 : 0
  return onHand / avgDailyDemand
}

export function classifyInventory(input: {
  onHand: number
  inTransit: number
  avgDailyDemand: number
  safetyStock: number
  reorderPoint: number
  leadTimeDays: number
}): InventoryStatus {
  const doh = daysOfCover(input.onHand, input.avgDailyDemand)
  if (input.onHand < input.safetyStock || doh < input.leadTimeDays) return 'critical'
  if (input.onHand < input.reorderPoint) return 'low'
  if (doh > 60) return 'overstock'
  return 'healthy'
}

export type ScenarioInput = {
  promoUpliftPct: number
  demandChangePct: number
  leadTimeDeltaDays: number
  serviceLevelPct: number
}

export type ScenarioResult = {
  effectiveDailyDemand: number
  effectiveLeadTime: number
  safetyStock: number
  reorderPoint: number
  cycleDays: number
  availableStock: number
  cycleDemand: number
  orderQty: number
  orderValue: number
  projectedEnding: number
  projectedDoh: number
  stockoutRiskPct: number
  riskLabel: 'low' | 'medium' | 'high'
  stockoutUnits: number
}

export type ScenarioBase = {
  onHand: number
  inTransit: number
  avgDailyDemand: number
  leadTimeDays: number
  caseSize: number
  unitCost: number
}

/**
 * Model persediaan transparan untuk simulator.
 * - Demand efektif = demand harian × (1 + perubahan demand) × (1 + uplift promo × 0.35).
 *   Bobot 0,35 mencerminkan hanya sebagian periode yang terkena promo.
 * - Safety stock = z(service level) × σ_harian × √lead time.
 * - Order = (demand selama lead time + review period + safety stock) − stok tersedia,
 *   dibulatkan ke atas dalam kelipatan case.
 * - Risiko stockout = P(demand siklus > stok tersedia) dengan pendekatan normal.
 */
export function simulateScenario(base: ScenarioBase, input: ScenarioInput): ScenarioResult {
  const demandFactor = 1 + input.demandChangePct / 100
  const promoFactor = 1 + (input.promoUpliftPct / 100) * 0.35
  const effectiveDailyDemand = Math.max(0, base.avgDailyDemand * demandFactor * promoFactor)
  const effectiveLeadTime = Math.max(0, Math.round(base.leadTimeDays + input.leadTimeDeltaDays))
  const cycleDays = effectiveLeadTime + REVIEW_PERIOD_DAYS
  const sigmaDaily = effectiveDailyDemand * CV
  const sigmaCycle = sigmaDaily * Math.sqrt(Math.max(cycleDays, 1))
  const z = zForServiceLevel(input.serviceLevelPct / 100)
  const safetyStock = z * sigmaDaily * Math.sqrt(Math.max(effectiveLeadTime, 1))
  const reorderPoint = effectiveDailyDemand * effectiveLeadTime + safetyStock
  const cycleDemand = effectiveDailyDemand * cycleDays
  const currentAvailable = base.onHand + base.inTransit
  const netRequirement = cycleDemand + safetyStock - currentAvailable
  const safeCase = Math.max(1, base.caseSize)
  const orderQty = netRequirement > 0 ? Math.ceil(netRequirement / safeCase) * safeCase : 0
  const availableStock = currentAvailable + orderQty
  const projectedEnding = availableStock - cycleDemand
  const zRisk = (availableStock - cycleDemand) / Math.max(sigmaCycle, 0.0001)
  const risk = clamp(1 - normalCdf(zRisk), 0, 1)
  const projectedDoh = effectiveDailyDemand > 0 ? availableStock / effectiveDailyDemand : 0

  return {
    effectiveDailyDemand,
    effectiveLeadTime,
    safetyStock,
    reorderPoint,
    cycleDays,
    availableStock,
    cycleDemand,
    orderQty,
    orderValue: orderQty * base.unitCost,
    projectedEnding,
    projectedDoh,
    stockoutRiskPct: risk * 100,
    riskLabel: risk < 0.05 ? 'low' : risk < 0.15 ? 'medium' : 'high',
    stockoutUnits: Math.max(0, cycleDemand - availableStock),
  }
}

export function computeSuggestedOrder(
  record: {
    onHand: number
    inTransit: number
    avgDailyDemand: number
    leadTimeDays: number
    caseSize: number
    unitCost: number
  },
  serviceLevelPct = 95,
): { qty: number; value: number; daysToOrder: number } {
  const result = simulateScenario(
    {
      onHand: record.onHand,
      inTransit: record.inTransit,
      avgDailyDemand: record.avgDailyDemand,
      leadTimeDays: record.leadTimeDays,
      caseSize: record.caseSize,
      unitCost: record.unitCost,
    },
    { promoUpliftPct: 0, demandChangePct: 0, leadTimeDeltaDays: 0, serviceLevelPct },
  )
  return {
    qty: result.orderQty,
    value: result.orderValue,
    daysToOrder: Math.max(0, Math.floor((record.onHand - record.avgDailyDemand * record.leadTimeDays) / Math.max(record.avgDailyDemand, 1))),
  }
}
