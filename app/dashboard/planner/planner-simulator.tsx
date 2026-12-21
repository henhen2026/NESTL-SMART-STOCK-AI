'use client'

import { useMemo, useState } from 'react'
import { Icon } from '@/components/icons'
import { StatusBadge } from '@/components/ui'
import { formatDecimal, formatNumber, formatPct, formatRupiahCompact } from '@/lib/format'
import { interpolate } from '@/lib/i18n/format'
import { useI18n } from '@/lib/i18n/provider'
import { simulateScenario, type ScenarioInput } from '@/lib/simulation'
import type { InventoryRecord } from '@/lib/types'

type PlannerSimulatorProps = {
  records: InventoryRecord[]
}

const PRESET_INPUTS: ScenarioInput[] = [
  { promoUpliftPct: 0, demandChangePct: 0, leadTimeDeltaDays: 0, serviceLevelPct: 95 },
  { promoUpliftPct: 15, demandChangePct: 5, leadTimeDeltaDays: 0, serviceLevelPct: 97 },
  { promoUpliftPct: 0, demandChangePct: 0, leadTimeDeltaDays: 5, serviceLevelPct: 97 },
  { promoUpliftPct: 0, demandChangePct: -5, leadTimeDeltaDays: 0, serviceLevelPct: 99 },
]

const BASELINE_INPUT: ScenarioInput = PRESET_INPUTS[0]

function sameInput(a: ScenarioInput, b: ScenarioInput): boolean {
  return (
    a.promoUpliftPct === b.promoUpliftPct &&
    a.demandChangePct === b.demandChangePct &&
    a.leadTimeDeltaDays === b.leadTimeDeltaDays &&
    a.serviceLevelPct === b.serviceLevelPct
  )
}

export function PlannerSimulator({ records }: PlannerSimulatorProps) {
  const { locale, t } = useI18n()
  const p = t.planner
  const [selectedId, setSelectedId] = useState(records[0]?.id ?? '')
  const [input, setInput] = useState<ScenarioInput>({
    promoUpliftPct: 15,
    demandChangePct: 5,
    leadTimeDeltaDays: 0,
    serviceLevelPct: 97,
  })

  const record = useMemo(
    () => records.find((item) => item.id === selectedId) ?? records[0],
    [records, selectedId],
  )

  const base = useMemo(
    () => ({
      onHand: record.onHand,
      inTransit: record.inTransit,
      avgDailyDemand: record.avgDailyDemand,
      leadTimeDays: record.leadTimeDays,
      caseSize: record.caseSize,
      unitCost: record.unitCost,
    }),
    [record],
  )

  const baseline = useMemo(() => simulateScenario(base, BASELINE_INPUT), [base])
  const scenario = useMemo(() => simulateScenario(base, input), [base, input])

  const orderDelta = scenario.orderQty - baseline.orderQty
  const orderDeltaPct = baseline.orderQty > 0 ? (orderDelta / baseline.orderQty) * 100 : null
  const riskWidth = Math.min(100, Math.max(2, scenario.stockoutRiskPct))
  const riskBarClass =
    scenario.riskLabel === 'high' ? ' risk-bar--tinggi' : scenario.riskLabel === 'medium' ? ' risk-bar--sedang' : ''
  const riskText = t.labels.risk[scenario.riskLabel]

  function signed(value: number): string {
    return `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatDecimal(Math.abs(value), 1, locale)}`
  }

  function update<K extends keyof ScenarioInput>(key: K, value: number) {
    setInput((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <div className="planner-grid">
      {/* Panel kontrol */}
      <div className="control-panel">
        <article className="card card-pad">
          <div className="field">
            <label htmlFor="planner-sku">{p.skuLocation}</label>
            <select
              id="planner-sku"
              className="select-input"
              value={record.id}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {records.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.locationName}
                </option>
              ))}
            </select>
          </div>

          <div className="row wrap mt-12">
            <StatusBadge status={record.status} />
            <span className="badge badge--neutral">
              <Icon name="inventory" size={13} />
              {interpolate(p.onHandBadge, { cases: formatNumber(record.onHand, locale) })}
            </span>
            <span className="badge badge--neutral">
              <Icon name="truck" size={13} />
              {interpolate(p.inTransitBadge, { cases: formatNumber(record.inTransit, locale) })}
            </span>
            <span className="badge badge--neutral">
              <Icon name="clock" size={13} />
              {interpolate(p.leadTimeBadge, { days: record.leadTimeDays })}
            </span>
          </div>

          <div className="assumption-note mt-16">
            <strong style={{ color: 'var(--ink)' }}>{record.name}</strong>{' '}
            {interpolate(p.assumptionNote, {
              name: '',
              sku: record.sku,
              location: record.locationName,
              demand: formatNumber(record.avgDailyDemand, locale),
              doh: formatDecimal(record.daysOfCover, 1, locale),
              safetyStock: formatNumber(record.safetyStock, locale),
              caseSize: record.caseSize,
            }).trim()}
          </div>
        </article>

        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{p.scenarioTitle}</h2>
              <p className="card-sub">{p.scenarioSub}</p>
            </div>
          </div>

          <div className="preset-row mt-16">
            {p.presets.map((preset, index) => {
              const presetInput = PRESET_INPUTS[index]
              if (!presetInput) return null
              const active = sameInput(input, presetInput)
              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                  title={preset.description}
                  aria-pressed={active}
                  onClick={() => setInput(presetInput)}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="mt-20" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="range-field">
              <div className="range-head">
                <label htmlFor="promo-uplift">{p.promoUplift}</label>
                <output htmlFor="promo-uplift">+{input.promoUpliftPct}%</output>
              </div>
              <input
                id="promo-uplift"
                className="range-input"
                type="range"
                min={0}
                max={50}
                step={1}
                value={input.promoUpliftPct}
                onChange={(event) => update('promoUpliftPct', Number(event.target.value))}
              />
              <span className="range-hint">{p.promoHint}</span>
            </div>

            <div className="range-field">
              <div className="range-head">
                <label htmlFor="demand-change">{p.demandChange}</label>
                <output htmlFor="demand-change">
                  {input.demandChangePct > 0 ? '+' : ''}
                  {input.demandChangePct}%
                </output>
              </div>
              <input
                id="demand-change"
                className="range-input"
                type="range"
                min={-20}
                max={30}
                step={1}
                value={input.demandChangePct}
                onChange={(event) => update('demandChangePct', Number(event.target.value))}
              />
              <span className="range-hint">{p.demandHint}</span>
            </div>

            <div className="range-field">
              <div className="range-head">
                <label htmlFor="lead-time-delta">{p.leadTimeDelta}</label>
                <output htmlFor="lead-time-delta">
                  {input.leadTimeDeltaDays > 0 ? '+' : ''}
                  {interpolate(p.daysValue, { days: input.leadTimeDeltaDays })}
                </output>
              </div>
              <input
                id="lead-time-delta"
                className="range-input"
                type="range"
                min={-2}
                max={14}
                step={1}
                value={input.leadTimeDeltaDays}
                onChange={(event) => update('leadTimeDeltaDays', Number(event.target.value))}
              />
              <span className="range-hint">{p.leadTimeHint}</span>
            </div>

            <div className="range-field">
              <div className="range-head">
                <label htmlFor="service-level">{p.serviceLevel}</label>
                <output htmlFor="service-level">{formatDecimal(input.serviceLevelPct, 1, locale)}%</output>
              </div>
              <input
                id="service-level"
                className="range-input"
                type="range"
                min={85}
                max={99.5}
                step={0.5}
                value={input.serviceLevelPct}
                onChange={(event) => update('serviceLevelPct', Number(event.target.value))}
              />
              <span className="range-hint">{p.serviceLevelHint}</span>
            </div>
          </div>
        </article>
      </div>

      {/* Hasil */}
      <div className="stack">
        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{p.compareTitle}</h2>
              <p className="card-sub">{p.compareSub}</p>
            </div>
          </div>

          <div className="compare-grid mt-16">
            <div className="compare-card">
              <span className="compare-label">{p.baselineLabel}</span>
              <div className="compare-big">
                {formatNumber(baseline.orderQty, locale)}
                <small>{p.caseSmall}</small>
              </div>
              <p>{p.baselineDesc}</p>
              <div className="metric-rows">
                <div className="metric-row">
                  <span>{p.metricOrderValue}</span>
                  <strong>{formatRupiahCompact(baseline.orderValue, locale)}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricSafetyStock}</span>
                  <strong>{interpolate(p.caseValue, { value: formatNumber(baseline.safetyStock, locale) })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricReorderPoint}</span>
                  <strong>{interpolate(p.caseValue, { value: formatNumber(baseline.reorderPoint, locale) })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricStockoutRisk}</span>
                  <strong>{formatPct(baseline.stockoutRiskPct, 1, locale)}</strong>
                </div>
              </div>
            </div>

            <div className="compare-card compare-card--scenario">
              <span className="compare-label">{p.scenarioLabel}</span>
              <div className="compare-big">
                {formatNumber(scenario.orderQty, locale)}
                <small>{p.caseSmall}</small>
              </div>
              <p>
                {orderDelta === 0
                  ? p.scenarioSame
                  : orderDelta > 0
                    ? interpolate(p.scenarioUp, {
                        cases: formatNumber(orderDelta, locale),
                        diff: orderDeltaPct !== null ? interpolate(p.diffPct, { value: signed(orderDeltaPct) }) : '',
                      })
                    : interpolate(p.scenarioDown, {
                        cases: formatNumber(Math.abs(orderDelta), locale),
                        diff: orderDeltaPct !== null ? interpolate(p.diffPct, { value: signed(orderDeltaPct) }) : '',
                      })}
              </p>
              <div className="metric-rows">
                <div className="metric-row">
                  <span>{p.metricDiff}</span>
                  <strong>
                    {orderDelta > 0 ? '+' : orderDelta < 0 ? '−' : ''}
                    {formatNumber(Math.abs(orderDelta), locale)} {p.caseSmall}
                  </strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricOrderValue}</span>
                  <strong>{formatRupiahCompact(scenario.orderValue, locale)}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricEffectiveDemand}</span>
                  <strong>{interpolate(p.casePerDay, { value: formatDecimal(scenario.effectiveDailyDemand, 1, locale) })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricEffectiveLeadTime}</span>
                  <strong>{interpolate(p.daysUnit, { days: scenario.effectiveLeadTime })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricSafetyStock}</span>
                  <strong>{interpolate(p.caseValue, { value: formatNumber(scenario.safetyStock, locale) })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricReorderPoint}</span>
                  <strong>{interpolate(p.caseValue, { value: formatNumber(scenario.reorderPoint, locale) })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricProjectedDoh}</span>
                  <strong>{interpolate(p.daysUnit, { days: formatDecimal(scenario.projectedDoh, 1, locale) })}</strong>
                </div>
                <div className="metric-row">
                  <span>{p.metricStockoutRisk}</span>
                  <strong>{formatPct(scenario.stockoutRiskPct, 1, locale)}</strong>
                </div>
              </div>

              <div className="risk-meter">
                <div className="risk-meter-head">
                  <span>{p.riskMeter}</span>
                  <strong>{riskText}</strong>
                </div>
                <div
                  className={`risk-bar${riskBarClass}`}
                  role="img"
                  aria-label={interpolate(p.riskAria, { pct: formatPct(scenario.stockoutRiskPct, 1, locale), label: riskText })}
                >
                  <span style={{ width: `${riskWidth}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="assumption-note mt-20">
            <strong style={{ color: 'var(--ink)' }}>{p.modelAssumptionTitle}</strong> {p.modelAssumption}
          </div>
        </article>

        <article className="card card-pad">
          <div className="card-head" style={{ padding: 0 }}>
            <div>
              <h2 className="card-title">{p.howTitle}</h2>
              <p className="card-sub">{p.howSub}</p>
            </div>
          </div>
          <div className="check-list mt-16">
            {p.howItems.map((item) => (
              <div className="check-row" key={item.q}>
                <span className="check-icon">
                  <Icon name="check" size={14} />
                </span>
                <div>
                  <strong>{item.q}</strong>
                  <span>{item.a}</span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  )
}
